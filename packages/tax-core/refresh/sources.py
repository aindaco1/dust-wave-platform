"""Read public agency tables as data. No addresses or consumer configuration leave Platform."""
import csv
import hashlib
import io
import json
import re
import urllib.request
import zipfile
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from email.utils import parsedate_to_datetime
from html import unescape

UTC = timezone.utc
LIMIT = 90 * 86400
HOSTS = {'www.tax.ny.gov', 'tax.illinois.gov', 'cdtfa.ca.gov', 'azdor.gov',
         'dor.mo.gov', 'floridarevenue.com', 'www.streamlinedsalestax.org'}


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


def book(data):
    from openpyxl import load_workbook
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        require(len(archive.infolist()) <= 100 and
                sum(i.file_size for i in archive.infolist()) <= 12_000_000, 'Oversize workbook')
    wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True, keep_links=False)
    try:
        sheet = wb.active
        require(len(wb.sheetnames) == 1 and sheet.max_row <= 15000, 'Unexpected workbook')
        return list(sheet.iter_rows(max_col=7, values_only=True))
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


def sst_rows(data, zipped, limit):
    if not zipped:
        yield from data.decode('ascii').splitlines()
        return
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        require(len(entries) == 1 and entries[0].filename.lower().endswith('.csv')
                and entries[0].file_size <= limit, 'Invalid SST archive')
        with archive.open(entries[0]) as stream:
            for row in stream:
                require(len(row) < 4096, 'SST line too long')
                yield row.decode('latin1').rstrip('\r\n')


def sst_table(kind, state):
    root = 'https://www.streamlinedsalestax.org/ratesandboundry/' + kind + '/'
    listing = fetch(root)[0].decode()
    names = re.findall(r'>(%s%s(20\d\d)Q([1-4])[A-Z]{3}\d{1,2}\.(?:csv|zip))<' % (state, kind[0]), listing)
    require(len(names) == 1, 'Missing or ambiguous SST listing')
    name, year, q = names[0]
    data, meta = source(root + name, 55_000_000)
    return date(int(year), int(q) * 3 - 2, 1), meta, sst_rows(data, name.endswith('zip'), 400_000_000)


def streamlined(today, groups, state, fips):
    start, rates_file, rows = sst_table('Rates', state)
    other, boundaries_file, boundaries = sst_table('Boundary', state)
    require(start == other, 'SST boundary and rate quarters differ')
    until = next_month(start, 3)
    first, last = start.strftime('%Y%m%d'), (until - timedelta(days=1)).strftime('%Y%m%d')
    table = {}
    for line in rows:
        code, kind, area, sales, _, _, _, since, through = line.split(',')
        require(code == fips and since.isdigit() and through.isdigit(), 'SST rate schema changed')
        if since <= first and through >= last:
            unique(table, (kind, area), ppm(sales, 1000000))
    require(('45', fips) in table, 'Missing SST state rate')
    wanted = {zip_code for _, _, zips in groups.values() for zip_code in zips}
    by_zip, partial = {}, set()
    for line in boundaries:
        row = line.split(',')
        require(len(row) == 89 and row[22] == row[23] == fips and row[0] in ('A', '4', 'Z')
                and row[1].isdigit() and row[2].isdigit(), 'SST boundary schema changed')
        if row[1] > last or row[2] < first:
            continue
        if row[0] == 'A':
            require(len(row[15]) == 5 and row[15].isdigit(), 'Invalid address ZIP')
            if row[15] in wanted:
                partial.add(row[15])
            continue
        lo, hi = row[17], row[19]
        require(len(lo) == len(hi) == 5 and lo.isdigit() and hi.isdigit() and lo <= hi, 'Bad ZIP range')
        for z in wanted:
            if not lo <= z <= hi:
                continue
            if (row[0] != 'Z' or row[1] > first or row[2] < last or z in by_zip or
                    row[18] or row[20] or any(row[26:29] + row[32:])):
                partial.add(z)
                continue
            ids = [('45', fips), ('00', row[24])]
            if row[25]:
                ids.append(('01', row[25]))
            if any(row[29:32]):
                require(row[29] == 'ST' and row[31] == '63', 'Unsupported SST district')
                ids.append(('63', row[30]))
            if all(i in table for i in ids):
                by_zip[z] = sum(table[i] for i in ids)
            else:
                partial.add(z)
    result = {}
    for group, (_, _, zips) in groups.items():
        totals = {by_zip.get(z) for z in zips}
        if not partial.intersection(zips) and len(totals) == 1 and None not in totals:
            total = totals.pop()
            if total > table['45', fips]:
                result[group] = [total]
    yield start, until, [rates_file, boundaries_file], result
