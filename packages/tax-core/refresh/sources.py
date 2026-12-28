"""Read public agency tables as data. No addresses or consumer configuration leave Platform."""
import csv
import hashlib
import io
import json
import re
import urllib.error
import urllib.request
import zipfile
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from email.utils import parsedate_to_datetime
from html import unescape

UTC = timezone.utc
LIMIT = 90 * 86400
HOSTS = {'www2.census.gov', 'arsstc.org', 'www.tax.ny.gov', 'tax.illinois.gov', 'cdtfa.ca.gov', 'azdor.gov',
         'dor.mo.gov', 'www.tax.virginia.gov', 'dor.wa.gov', 'floridarevenue.com', 'www.streamlinedsalestax.org'}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(data):
    return json.dumps(data, sort_keys=True, separators=(',', ':')).encode()


def stamp(dt):
    return dt.astimezone(UTC).isoformat(timespec='seconds').replace('+00:00', 'Z')


def midnight(day):
    return datetime.combine(day, datetime.min.time(), UTC)


def next_month(day, count=1):
    year, month = divmod(day.month - 1 + count, 12)
    return date(day.year + year, month + 1, 1)


def quarter(day):
    return day.replace(month=1 + (day.month - 1) // 3 * 3, day=1)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError('Unexpected redirect from agency')


def fetch(url, limit=5_000_000):
    parts = urllib.parse.urlsplit(url)
    require(parts.scheme == 'https' and parts.netloc in HOSTS, 'Unexpected source')
    req = urllib.request.Request(url, headers={'User-Agent': 'DustWave-tax-core/1.0'})
    with urllib.request.build_opener(NoRedirect).open(req, timeout=60) as response:
        data = response.read(limit + 1)
        require(response.status == 200 and 0 < len(data) <= limit, 'Empty or oversized source')
        require(int(response.headers.get('Content-Length', len(data))) == len(data), 'Truncated source')
        return data, response.headers.get('Last-Modified')


def source(url, limit=5_000_000):
    data, modified = fetch(url, limit)
    require(modified, 'Missing agency modification date')
    updated = parsedate_to_datetime(modified)
    require(updated.tzinfo and updated <= datetime.now(UTC), 'Invalid agency date')
    return data, {'url': url, 'updated': stamp(updated), 'sha256': digest(data)}


def ppm(value, factor=10000):
    require(re.fullmatch(r'(?:\d{1,2})?(?:\.\d{1,6})?', value) and value, 'Invalid decimal')
    scaled = Decimal(value) * factor
    require(scaled == int(scaled) and 0 <= scaled <= 250000, 'Unsupported rate or precision')
    return int(scaled)


def key(name):
    return re.sub(r'[^A-Z0-9]', '', name.upper())


def unique(table, name, value):
    require(name not in table, f'Duplicate jurisdiction {name}')
    table[name] = value


def pdf(data):
    from pypdf import PdfReader
    doc = PdfReader(io.BytesIO(data))
    require(1 <= len(doc.pages) <= 10, 'Unexpected PDF length')
    return [p.extract_text(extraction_mode='layout') for p in doc.pages]


def book(data, name=None, columns=7, meta=None):
    from openpyxl import load_workbook
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        require(len(archive.infolist()) <= 100 and
                sum(i.file_size for i in archive.infolist()) <= 12_000_000, 'Oversize workbook')
    wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True, keep_links=False)
    try:
        require(name in wb.sheetnames if name else len(wb.sheetnames) == 1, 'Unexpected workbook')
        if meta is not None:
            modified = wb.properties.modified
            require(modified and modified.tzinfo is None, 'Missing workbook revision')
            meta['updated'] = min(meta['updated'], stamp(modified.replace(tzinfo=UTC)))
        sheet = wb[name] if name else wb.active
        require(sheet.max_row <= 15000, 'Unexpected worksheet size')
        return list(sheet.iter_rows(max_col=columns, values_only=True))
    finally:
        wb.close()


# A period contains only new general rates, keyed to the reviewed jurisdiction
# combinations. No expired source contributes a number to a new combined rate.
def period(start, until, files, groups, lookup):
    rates = {}
    for group, (county, city, _) in groups.items():
        result = lookup(county, city)
        if result is not None:
            rates[group] = result if isinstance(result, list) else [result]
    return start, until, files, rates


def fractions(rate):
    return int(rate[0]) * 10000 + ' ⅛¼⅜½⅝¾⅞'.index(rate[1:] or ' ') * 1250


def new_york(today, groups):
    # The current quarterly return independently prints the general rates.
    # Require agreement by reporting code with the standing jurisdiction table.
    data, meta = source('https://www.tax.ny.gov/pdf/current_forms/st/st100.pdf')
    standing, check = source('https://www.tax.ny.gov/pdf/publications/sales/pub718.pdf')
    pages = pdf(data)
    require('ST-100' in pages[0], 'Unexpected NY return')
    table = pdf(standing)[0]
    effective = datetime.strptime(re.search(r'Effective\s+(\w+ \d+, \d{4})', table)[1], '%B %d, %Y').date()
    require(effective <= today, 'Future NY table')
    codes = {}
    for rate, code in re.findall(r'\s(\d[⅛¼⅜½⅝¾⅞]?)\s+(\d{4})\b', table):
        unique(codes, code, fractions(rate))
    rates, places = {}, {}
    for label, code, rate in re.findall(
            r'^\s*(.+?)\s+[A-Z]{2}\s+(\d{4})\s+\.00\s+\.00\s+(\d[⅛¼⅜½⅝¾⅞]?)%', '\n'.join(pages), re.M):
        unique(rates, code, fractions(rate))
        if code in codes and code not in ('0021', '8081'):
            city = '(city)' in label
            name = label.split(' (')[0].removesuffix(' County')
            unique(places, (key(name), city), code)
    require(len(codes) >= 75 and all(rates.get(c) == v for c, v in codes.items()), 'NY tables disagree')
    base, mctd = rates['0021'], rates['8061'] - rates['0021']
    require(base + mctd + rates['8091'] == rates['8081'], 'NYC component conflict')

    def lookup(county, city):
        if county in {'BRONX', 'KINGS', 'NEWYORK', 'QUEENS', 'RICHMOND'}:
            return [base, mctd, rates['8091']]
        code = places.get((city, True), places.get((county, False)))
        if code:
            district = mctd if county in {'DUTCHESS', 'NASSAU', 'ORANGE', 'PUTNAM', 'ROCKLAND',
                                          'SUFFOLK', 'WESTCHESTER'} else 0
            return [base, district, rates[code] - base - district]

    # The older standing publication is only a veto, never the freshness clock.
    meta['crossCheck'] = check
    yield period(effective, None, [meta], groups, lookup)


def illinois(today, groups):
    root = 'https://tax.illinois.gov'
    listing = fetch(root + '/research/taxrates/sales-tax-rate-machine-readable-files.html')[0].decode()
    links = re.findall(r'href="(/[a-z/-]+/ordmache-(?:current|prior)\.txt)">Effective - (\d\d/\d\d/\d{4})', listing)
    require(len(links) == 2, 'IL general merchandise file list changed')
    until = None
    for path, label in links:
        start = datetime.strptime(label, '%m/%d/%Y').date()
        require(not until or start < until, 'IL periods out of order')
        if until and until <= today:
            break
        data, meta = source(root + path)
        rates = {}
        for row in data.decode('ascii').splitlines():
            require(len(row) == 211 and re.fullmatch(r'\d{3}-\d{4}-\d', row[:10])
                    and row[60] in 'NY' and row[61:74].isdigit(), 'Invalid IL record')
            city, county = key(row[10:35]), key(row[35:60])
            # The address addendum can override the general merchandise rate.
            if row[60] == 'Y' or row[89] == 'Y':
                continue
            require(row[61:69] <= start.strftime('%Y%m%d'), 'Future IL record')
            area = (county, '' if city == county + 'COUNTY' else city)
            if area in rates:
                rates[area] = None  # Multiple records need address-level disambiguation.
            else:
                rates[area] = int(row[69:74]) * 10
        require(len(rates) > 1200, 'Incomplete IL file')
        yield period(start, until, [meta], groups, lambda county, city: rates.get((county, city)))
        until = start


def arizona(today, groups):
    start = today.replace(day=1)
    url = 'https://azdor.gov/sites/default/files/document/TPT_RATETABLE_ALL_' + start.strftime('%m%d%Y') + '.csv'
    data, meta = source(url)
    rows = csv.reader(io.StringIO(data.decode('utf-8-sig')), strict=True)
    require(next(rows) == 'RegionCode RegionName BusinessCode BusinessCodesName TaxRate TaxRateType RateStartDate RateEndDate'.split(), 'AZ schema changed')
    rates = {}
    for code, name, business, desc, rate, unit, first, last in rows:
        if business != '017' or '(' in name:
            continue
        require(unit == 'Percent' and desc == 'RETAIL' and len(code) in (2, 3), 'Unknown AZ retail category')
        dates = [datetime.strptime(v.split()[0], '%m/%d/%Y').date() for v in (first, last)]
        if dates[0] <= start <= dates[1]:
            require(dates[1] >= next_month(start) - timedelta(days=1), 'Mid-month AZ rate change')
            unique(rates, (key(name), len(code)), ppm(rate))
    require(len(rates) >= 90, 'Incomplete AZ file')

    def lookup(county, city):
        # The county total includes the state portion. Add only exact city matches.
        if (county, 3) in rates and (not city or (city, 2) in rates):
            return rates[county, 3] + (rates[city, 2] if city else 0)
    yield period(start, next_month(start), [meta], groups, lookup)


def california(today, groups):
    root = 'https://cdtfa.ca.gov/taxes-and-fees/'
    page = fetch(root + 'rates.aspx')[0].decode()
    label = re.search(r'Rates \(effective (\w+ 1, \d{4})\)', page, re.I)
    require(label, 'Missing CA effective date')
    start = datetime.strptime(label[1], '%B %d, %Y').date()
    require(start <= today, 'Future CA table')
    # Dynamic HTML response dates change per request. Use the dated agency
    # edition, bounded by its publication and operative date, and hash the rows.
    document, edition = source('https://cdtfa.ca.gov/formspubs/cdtfa95.pdf')
    require('Operative ' + label[1] in ' '.join(pdf(document)[0].split()), 'CA edition mismatch')
    rows = re.findall(r'<td class="text-nowrap">([^<]+)</td><td [^>]+>([.\d]+)%</td>'
                      r'<td class="text-nowrap">([^<]+)</td><td>(City|County)</td><td></td>', page)
    rates = {}
    for name, value, county, kind in rows:
        if kind == 'County' and name != county + ' County':
            continue
        unique(rates, (key(unescape(county)), key(unescape(name)) if kind == 'City' else ''), ppm(value))
    require(len(rates) >= 480, 'Incomplete CA table')
    active = {'url': root + 'rates.aspx', 'sha256': digest(canonical(rows)), 'hashOf': 'table rows',
              'updated': min(stamp(midnight(start)), edition['updated'])}
    yield period(start, next_month(start, 3), [active, edition], groups, lambda c, t: rates.get((c, t)))

    upcoming = next_month(start, 3)
    filename = f'SalesTaxRates{upcoming.month}-1-{upcoming.year % 100:02}.xlsx'
    if filename in fetch(root + 'sales-use-tax-rates.htm')[0].decode():
        data, meta = source(root + filename)
        sheet = book(data)
        require(sheet[2][:5] == ('Location', 'Rate', 'County', 'Type', 'Notes'), 'CA schema changed')
        rates = {}
        for name, value, county, kind, notes, *_ in sheet[3:]:
            if notes or kind not in ('City', 'County') or (kind == 'County' and name != county + ' County'):
                continue
            unique(rates, (key(county), key(name) if kind == 'City' else ''), ppm(str(value), 1000000))
        require(len(rates) >= 480, 'Incomplete CA workbook')
        yield period(upcoming, next_month(upcoming, 3), [meta], groups, lambda c, t: rates.get((c, t)))


def missouri(today, groups):
    start = quarter(today)
    for first in (start, next_month(start, 3)):
        if (first - today).days > 35:
            continue
        home = 'https://dor.mo.gov'
        info = home + f'/taxation/business/tax-types/sales-use/rate-tables/{first.year}/'
        links = re.findall(r'href="(/pdf/rates/\d{4}/[a-zA-Z]+\d{4}\.xlsx)">(\d\d/\d{4}) - (\d\d/\d{4})', fetch(info)[0].decode())
        target = max(first, today)
        matches = [(url, datetime.strptime(a, '%m/%Y').date(), next_month(datetime.strptime(b, '%m/%Y').date()))
                   for url, a, b in links if a.endswith(str(first.year))]
        choices = [(url, a, b) for url, a, b in matches if a <= target < b]
        if not choices and first > today:
            continue
        require(len(choices) == 1, 'Missing or ambiguous MO quarter')
        url, start_at, end = choices[0]
        data, meta = source(home + url)
        sheet = book(data)
        heading = sheet[6][0].strip()
        require(heading.startswith(start_at.strftime('%B')) and str(start_at.year) in heading and
                ' '.join(sheet[14][3].split()) == 'Sales Tax Rate (0000)', 'MO schema changed')
        revision = datetime.strptime(re.search(r'Updated (\d+/\d+/\d{4})', heading)[1], '%m/%d/%Y').date()
        meta['updated'] = min(meta['updated'], stamp(midnight(revision)))
        rates = {}
        for _, name, code, rate, *_ in sheet[15:]:
            if not code or not re.fullmatch(r'\d{5}-\d{3}-000', str(code)):
                continue
            names = [key(n) for n in name.splitlines()]
            if code.startswith('00000-'):
                county, city = names[0], ''
            elif len(names) > 1:
                city, county = names[:2]
            else:
                continue
            if county.endswith('COUNTY'):
                value = ppm(str(rate), 1000000) if isinstance(rate, float) else ppm(rate.removesuffix('%'))
                unique(rates, (county[:-6], city), value)
        require(len(rates) >= 800, 'Incomplete MO file')
        yield period(start_at, end, [meta], groups, lambda c, t: rates.get((c, t)))


def florida(today, groups):
    for year in range(today.year, today.year + (2 if today.month == 12 else 1)):
        url = f'https://floridarevenue.com/Forms_library/current/dr15dss_{year % 100:02}.pdf'
        data, meta = source(url)
        page = pdf(data)[0]
        require(f'for Calendar Year {year}' in ' '.join(page.split()), 'Unexpected FL calendar year')
        rates = {}
        for county, _, _ in groups.values():
            # Match whole names in the two-column table. Never read a sub-rate.
            pattern = r'(?<!\S)' + r'\W*'.join(county) + r'\s+(None|[.\d]+%)'
            values = re.findall(pattern, page.upper().replace('NONE', 'None'))
            require(len(values) == 1, f'FL county missing or ambiguous: {county}')
            if values[0] != 'None':
                rates[county] = [60000, ppm(values[0][:-1])]
        yield period(date(year, 1, 1), date(year + 1, 1, 1), [meta], groups, lambda c, t: rates.get(c))


def virginia(today, groups, counties, blocked):
    # The ST-1 schedule is a veto only. It may predate this year's publication.
    from pypdf import PdfReader
    root = 'https://www.tax.virginia.gov/sites/default/files/'
    year = today.year
    # An annual worksheet may be unavailable until late in the tax year.
    # Never project last year's worksheet forward while waiting for it.
    try:
        data, meta = source(root + f'vatax-pdf/{year}-760py-instructions.pdf')
    except urllib.error.HTTPError as exc:
        if exc.code != 404:
            raise
        return
    doc = PdfReader(io.BytesIO(data))
    require(23 <= len(doc.pages) <= 80 and f'{year} Virginia Form 760PY' in doc.metadata.title,
            'Unexpected VA instructions')
    modified = doc.metadata.modification_date
    require(modified and modified.tzinfo, 'Missing VA revision')
    meta['updated'] = min(meta['updated'], stamp(modified))
    column = '\n'.join(line[:58] for line in doc.pages[22].extract_text(extraction_mode='layout').splitlines())
    rates, rate = {}, None
    for line in column.splitlines():
        match = re.match(r'^([\d.]+)% General Rate', line)
        if match:
            rate = ppm(match[1])
        elif rate and '•' in line:
            for locality in line.split('•')[1:]:
                name = locality.strip()
                if name.startswith('City of '):
                    name = name[8:] + ' City'
                require(name.endswith((' County', ' City')), 'Unexpected VA locality')
                unique(rates, key(name.removesuffix(' County')), rate)
    require(len(rates) == 39 and 'Apply in all other Virginia cities and counties' in column,
            'Incomplete VA worksheet')
    form, check = source(root + 'taxforms/sales-use-tax/any/st-1-any.pdf')
    schedule = PdfReader(io.BytesIO(form))
    require(len(schedule.pages) == 17, 'Unexpected VA schedule')
    table = '\n'.join(p.extract_text(extraction_mode='layout') for p in schedule.pages[13:])
    standing, by_fips = {}, {}
    for fips, name, value in re.findall(r'^(51\d{3})\s+(.+?)\s+([\d.]+)%\s+1\.00%', table, re.M):
        unique(by_fips, fips, ppm(value))
        unique(standing, key(name.strip().removesuffix(' County')), ppm(value))
    require(len(standing) == 133 and {n: v for n, v in standing.items() if v != rate} == rates,
            'VA tables disagree')
    meta['crossCheck'] = check
    for county, _, zips in groups.values():
        for z in zips:
            if any(by_fips.get(code) != rates.get(county) for code in counties.get(z, ())):
                blocked.add(z)
    yield period(date(year, 1, 1), date(year + 1, 1, 1), [meta], groups, lambda c, t: rates.get(c))


def alaska_zips(sheet, general, caps, start):
    require(len(sheet) >= 150 and sheet[0][11:13] == ('totalsalestax', 'effectivedate') and
            general[3][1] == 'Borough Tax Rate' and caps[0][1] == 'Tax cap (Y/N)', 'AK schema changed')
    # All cap categories must permit the Worker's conservative $500 subtotal ceiling.
    thresholds = {}
    for area, flag, title, price, maximum, *_ in caps[1:]:
        if area:
            name = key(area.strip().removesuffix(' of'))
            if flag == 'N' and maximum == 'No Maximum':
                limit = float('inf')
            elif flag == 'Y' and isinstance(price, (int, float)) and price >= 500 and isinstance(maximum, (int, float)):
                limit = maximum
            else:
                limit = 0
            unique(thresholds.setdefault(name, {}), key(title or ''), limit)
    required = {'ISTHEREASALESTAXCAPONASINGLEITEM', 'ISTHEREASALESTAXCAPONATRANSACTION',
                'ISTHEREASALESTAXCAPONASINGLESERVICE', 'VEHICLESALE'}
    allowed = {}
    for name, base, code, _, collecting, effective, city, *_ in general[4:]:
        if city or not code or not isinstance(collecting, datetime) or not isinstance(effective, datetime):
            continue
        rules = thresholds.get(key(name), {})
        if rules.keys() == required and min(rules.values()) >= 500 * base and max(collecting, effective).date() <= start:
            borough = key(name.split(',')[0].removesuffix(' Borough'))
            unique(allowed, code, (borough, ppm(str(base), 1000000), effective))
    result, blocked = {}, set()
    for z, state, borough, code, _, city, inside, base, county, municipal, local, total, effective in sheet[1:]:
        z = str(z)
        require(re.fullmatch('[0-9]{5}', z) and state == 'AK', 'Invalid AK ZIP')
        rate = ppm(str(total))
        if (inside or city or base != 0 or municipal != 0 or local != 0 or county != total or
                not rate or allowed.get(code) != (key(borough), rate, effective) or
                result.setdefault(z, (code, rate)) != (code, rate)):
            blocked.add(z)
    return {'z' + z: [rate] for z, (_, rate) in result.items() if z not in blocked}


def alaska(today, groups):
    page = fetch('https://arsstc.org/business-sellers/tax-rates/')[0].decode()
    root = r'https://arsstc\.org/wp-content/uploads/\d{4}/\d\d/'
    for start in (today.replace(day=1), next_month(today)):
        label = f'{start.month}-1-'
        urls = []
        names = ('ARSSTC-Sales-Tax-Rate-Sheet-' + label + start.strftime('%y'),
                 'ARRSTC-Sales-Tax-Rate-Sheet-with-Zip-Codes-' + label + str(start.year))
        for name in names:
            matches = set(re.findall(r'href="(' + root + name + r'\.xlsx)"', page))
            require(len(matches) <= 1, 'Ambiguous Alaska workbook')
            urls.extend(matches)
        if not urls:
            if start > today:
                continue
            # Some hosts receive an empty listing. Require both original
            # dated commission workbooks even when discovery is unavailable.
            urls = [f'https://arsstc.org/wp-content/uploads/{start:%Y/%m}/{name}.xlsx' for name in names]
        require(len(urls) == 2, 'Missing paired Alaska rate sheets')
        general, rates_meta = source(urls[0])
        zips, zip_meta = source(urls[1])
        for meta in (rates_meta, zip_meta):
            meta['updated'] = min(meta['updated'], stamp(midnight(start)))
        rates = alaska_zips(book(zips, 'Generals Remote Sales Tax', 13, zip_meta),
                            book(general, 'General Remote Sales Tax', meta=rates_meta), book(general, 'Tax Caps'), start)
        yield start, next_month(start), [rates_meta, zip_meta], {k: v for k, v in rates.items() if k in groups}
