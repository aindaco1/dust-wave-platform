"""State-published Streamlined Sales Tax general sales rates and ZIP boundaries."""
import io
import re
import zipfile
from collections import Counter
from datetime import date, datetime, timedelta
from functools import lru_cache

from sources import book, fetch, midnight, next_month, ppm, require, source, stamp, unique

# FIPS, minimum active (Z, ZIP+4, address) records and reviewed ZIP baseline.
# A missing override file could make *more* ZIPs appear safe.
STATES = {
    'AR': ('05', (650, 550000, 1400000), 110),
    'GA': ('13', (700, 75000, 1700000), 500),
    'KS': ('20', (700, 80000, 480000), 49),
    'MN': ('27', (500, 18000, 0), 450),
    'ND': ('38', (320, 20000, 0), 30),
    'TN': ('47', (700, 170000, 800000), 235),
    'UT': ('49', (300, 530000, 0), 92),
    'VT': ('50', (32, 1500, 150000), 1),
    'WA': ('53', (650, 570000, 800000), 315),
    'WI': ('55', (780, 160000, 700000), 60),
    'WY': ('56', (175, 2400, 8), 150),
}


def sst_rows(data, zipped, limit):
    if not zipped:
        yield from data.decode('ascii').splitlines()
        return
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        entries = archive.infolist()
        require(len(entries) == 1 and entries[0].filename.lower().endswith('.csv')
                and entries[0].file_size <= limit, 'Invalid SST archive')
        with archive.open(entries[0]) as stream:
            for i, row in enumerate(stream):
                if i == 0:
                    row = row.removeprefix(b"\xef\xbb\xbf")
                require(len(row) < 4096, 'SST line too long')
                yield row.decode('latin1').rstrip('\r\n')


@lru_cache(maxsize=2)
def listing(root):
    return fetch(root)[0].decode()


def revision_date(start, label):
    # Uploads on the exchange can be weeks later than the state revision.
    revised = datetime.strptime(label + '2000', '%b%d%Y')
    year = start.year - (revised.month > start.month + 2)
    return date(year, revised.month, revised.day)


def sst_table(kind, state):
    root = 'https://www.streamlinedsalestax.org/ratesandboundry/' + kind + '/'
    names = re.findall(r'>(%s%s(20\d\d)Q([1-4])([A-Z]{3}\d{1,2})\.(?:csv|zip))<' % (state, kind[0]), listing(root))
    require(len(names) == 1, 'Missing or ambiguous SST listing')
    name, year, q, label = names[0]
    data, meta = source(root + name, 55_000_000)
    start = date(int(year), int(q) * 3 - 2, 1)
    revision = revision_date(start, label)
    meta['updated'] = min(meta['updated'], stamp(midnight(revision)))
    return start, meta, sst_rows(data, name.endswith('zip'), 400_000_000)


@lru_cache(maxsize=8192)
def valid_day(day):
    require(len(day) == 8 and day.isascii() and day.isdigit(), 'Invalid SST date')
    date.fromisoformat(day)
    return day


def general_rates(rows, fips, first, last):
    table = {}
    for line in rows:
        code, kind, area, sales, _, _, _, since, through = line.split(',')
        require(code == fips and kind.isdigit() and area and valid_day(since) <= valid_day(through),
                'SST rate schema changed')
        if since <= last and through >= first:
            # Reject overlapping and partial-quarter components, including duplicates.
            rate = ppm(sales, 1000000) if since <= first and through >= last else None
            key = (kind.zfill(2), area)
            if key in table:
                require(table[key] is None and rate is None, 'Overlapping SST rates')
            table[key] = rate
    require(table.get(('45', fips)), 'Missing SST state rate')
    return table


def unanimous_zips(lines, state, first, last, minimum, claims=None):
    fips = STATES[state][0]
    seen, full, blocked = {}, set(), set()
    counts = Counter()
    for line in lines:
        row = line.split(',')
        kind, since, through = row[:3]
        kind = kind.upper()
        require((len(row) == 89 or (state == 'WA' and len(row) == 90 and not row[-1]))
                and row[22] == row[23] == fips and kind in ('A', '4', 'Z'), 'SST boundary schema changed')
        inverted = valid_day(since) > valid_day(through)
        if not inverted and (since > last or through < first):
            continue
        counts[kind] += 1
        lo, hi = (row[15], row[15]) if kind == 'A' else (row[17], row[19])
        require(len(lo) == len(hi) == 5 and lo.isdigit() and hi.isdigit() and
                abs(int(hi) - int(lo)) <= 2000, 'Bad ZIP range')
        invalid = inverted or lo > hi or since > first or through < last
        if kind == 'Z':
            invalid |= (row[18], row[20]) not in (('', ''), ('0000', '0000'))
        if kind == '4':
            invalid |= not (row[18].isdigit() and row[20].isdigit() and
                            len(row[18]) == len(row[20]) == 4 and (lo, row[18]) <= (hi, row[20]))
        # Compare reporting code, county, city, class and all district slots.
        # Coordinates vary by address and are not taxing jurisdictions.
        signature = (row[21], row[24], row[25], row[26], tuple(row[29:89]))
        zips = (lo,) if lo == hi else (f'{z:05d}' for z in range(int(min(lo, hi)), int(max(lo, hi)) + 1))
        for z in zips:
            if invalid or seen.setdefault(z, signature) != signature or (kind == 'Z' and z in full):
                blocked.add(z)
            if kind == 'Z':
                full.add(z)
    require(all(counts[k] >= n for k, n in zip('Z4A', minimum)), 'Incomplete SST boundary file')
    if claims is not None:
        for z in seen.keys() | blocked:
            claims.setdefault(z, set()).add(state)
    if blocked:
        print(f'{state} excluded {len(blocked)} ZIPs with conflicting or incomplete boundaries')
    return {z: seen[z] for z in full - blocked}


def washington(start, until):
    # Independent DOR total by location code, including county district add-ons.
    root = 'https://dor.wa.gov'
    page = fetch(root + '/taxes-rates/sales-use-tax-rates/local-sales-use-tax')[0].decode()
    label = f'Q{(start.month + 2) // 3}{start:%y}'
    paths = set(re.findall(r'href="(/sites/default/files/[\d-]+/LSU_' + label + r'_Excel_Alpha(?:_\d+)?\.xlsx)"', page))
    require(len(paths) == 1, 'Missing or ambiguous WA general schedule')
    blob, meta = source(root + paths.pop())
    sheet = book(blob, meta=meta)
    end = until - timedelta(days=1)
    require(f'Effective {start:%B} 1 - {end:%B %d, %Y}' in sheet[0][1]
            and sheet[1][2] == 'Location code' and 'Combined sales' in sheet[1][5], 'WA schema changed')
    totals = {}
    for _, _, code, local, base, total, _ in sheet[2:]:
        if code is not None:
            require(type(code) is int and abs(local + base - total) < 1e-12 and
                    abs(total * 1_000_000 - round(total * 1_000_000)) < 1e-6, 'Invalid WA total')
            unique(totals, f'{code:05d}', round(total * 1_000_000))
    require(len(totals) >= 380, 'Incomplete WA schedule')
    return totals, meta


def combined(state, signature, rates, check):
    code, county, city, _, special = signature
    if state in ('TN', 'WA', 'VT'):
        if county and city:
            return None  # City already includes county in TN and WA.
    elif not county or (state == 'WY' and city):
        return None
    ids = []
    if county:
        ids.append(('00', county))
    if city:
        ids.append(('01', city))
    for i in range(0, len(special), 3):
        agency, area, kind = special[i:i + 3]
        if not (agency or area or kind):
            continue
        if agency != 'ST' or not area:
            return None
        if state == 'WA' and kind == '45' and area == 'L' + code[1:]:
            ids.append(('63', area))
        elif state in ('GA', 'KS', 'MN') and kind == '63':
            ids.append(('63', area))
        else:
            return None
    if len(set(ids)) != len(ids) or any(rates.get(i) is None for i in ids):
        return None
    local = sum(rates[i] for i in ids)
    if local <= 0:
        return None
    total = rates['45', STATES[state][0]] + local
    if state == 'WA' and check.get(code) != total:
        return None
    return total


def streamlined(today, groups, state, *, counties=None, claims=None):
    start, rate_file, rows = sst_table('Rates', state)
    other, boundary_file, boundaries = sst_table('Boundary', state)
    require(start == other, 'SST boundary and rate quarters differ')
    until = next_month(start, 3)
    first, last = start.strftime('%Y%m%d'), (until - timedelta(days=1)).strftime('%Y%m%d')
    fips, minimum, _ = STATES[state]
    rates = general_rates(rows, fips, first, last)
    files = [rate_file, boundary_file]
    check = {}
    if state == 'WA':
        check, meta = washington(start, until)
        files.append(meta)
    result = {}
    for z, signature in unanimous_zips(boundaries, state, first, last, minimum, claims).items():
        county_codes = (counties or {}).get(z, set())
        if county_codes and (len(county_codes) != 1 or
                             any(not code.startswith(fips) for code in county_codes) or
                             (signature[1] and fips + signature[1] not in county_codes)):
            continue
        if 'z' + z in groups:
            total = combined(state, signature, rates, check)
            if total is not None:
                result['z' + z] = [total]
    yield start, until, files, result
