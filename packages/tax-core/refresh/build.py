"""Create a review candidate without touching worker configuration or the base ZIP index."""
import argparse
import json
import os
import re
import tempfile
from datetime import datetime, timedelta
from functools import partial
from pathlib import Path

from sources import (UTC, LIMIT, arizona, california, canonical, digest, florida, illinois,
                     key, midnight, missouri, new_york, require, streamlined)

DATA = Path(__file__).resolve().parents[1] / 'data'
BASE = DATA / 'open-us-tax.json'
SNAPSHOT = DATA / 'state-rates.json'
FEEDS = {'AZ': arizona, 'CA': california, 'FL': florida, 'IL': illinois, 'MO': missouri, 'NY': new_york,
         'GA': partial(streamlined, state='GA', fips='13'), 'KS': partial(streamlined, state='KS', fips='20')}


def bindings(base, state):
    """Use the licensed mapping as a crosswalk only. Reject mixed or competing places."""
    result = {}
    for z, ids in base['zipCodes'].items():
        places = [base['authorities'][i] for i in ids]
        if {p['state'] for p in places} != {state}:
            continue
        counties = [p['name'] for p in places if p['type'] == 'county']
        cities = [p['name'] for p in places if p['type'] == 'city']
        if len(counties) != 1 or len(cities) > 1 or sum(p['type'] == 'state' for p in places) != 1:
            continue
        county = key(counties[0].removesuffix(' County').removesuffix(' (City and County)'))
        city = key(cities[0]) if cities else ''
        result.setdefault('.'.join(ids), (county, city, []))[2].append(z)
    return result


def candidate(state, record, groups, previous, now):
    first, end, files, rates = record
    require(files and (not end or first < end), 'Invalid source period')
    for file in files:
        require(re.fullmatch('[0-9a-f]{64}', file['sha256']), 'Invalid digest')
        require(datetime.fromisoformat(file['updated']) <= now, 'Future source timestamp')
        # A server-side copy or touch cannot extend a previously reviewed file.
        for old in previous:
            for prior in old['files']:
                if prior['sha256'] == file['sha256']:
                    file['updated'] = min(file['updated'], prior['updated'])
    updated = min(f['updated'] for f in files)
    cutoff = datetime.fromisoformat(updated) + timedelta(seconds=LIMIT)
    if cutoff <= max(now, midnight(first)) or (end and midnight(end) <= now):
        print(f'{state} {first} expired or unusable before activation. No renewal.')
        return None
    count = sum(len(groups[g][2]) for g in rates)
    minimum = max([sum(len(g[2]) for g in groups.values())] + [old['zipCount'] for old in previous])
    require(count and count * 5 >= minimum * 4, f'{state} lost over 20% of eligible ZIPs ({count}/{minimum})')
    for values in rates.values():
        require(len(values) == {'NY': 3, 'FL': 2}.get(state, 1) and
                all(type(rate) is int and rate >= 0 for rate in values) and
                10000 <= sum(values) <= 250000, 'Invalid general rate')
    result = {'from': str(first), 'until': str(end) if end else None, 'sourceUpdatedAt': updated,
              'files': files, 'zipCount': count, 'rates': rates}
    result['sha256'] = digest(canonical(result))
    return result


def build(base, previous, now, feeds=FEEDS):
    require(len(base['zipCodes']) >= 1000 and base['schemaVersion'] == 1, 'Incomplete base ZIP index')
    index = digest(canonical([base['zipCodes'], base['authorities']]))
    require(previous.get('indexSha256', index) == index, 'Review ZIP index migration separately')
    output = {'schemaVersion': 1, 'baseSha256': base['sha256'], 'indexSha256': index, 'states': {}}
    total = 0
    for state, feed in feeds.items():
        require(state not in base['excludedStates'], 'Excluded state')
        groups = bindings(base, state)
        old = previous.get('states', {}).get(state, [])
        periods = []
        print(f'Checking {state}', flush=True)
        for row in feed(now.date(), groups):
            item = candidate(state, row, groups, old, now)
            if item:
                periods.append(item)
        periods.sort(key=lambda p: p['from'])
        for a, b in zip(periods, periods[1:]):
            require(a['until'] and a['until'] <= b['from'], 'Overlapping state editions')
        if not periods:
            print(f'::warning::{state} has no fresh edition. Use regional fallback after expiry.')
            # Retain original provenance to recognize identical publications next time.
            require(all(datetime.fromisoformat(p['sourceUpdatedAt']) + timedelta(seconds=LIMIT) <= now or
                        (p['until'] and p['until'] <= str(now.date())) for p in old),
                    f'{state} lost a live edition')
            periods = old
        else:
            total += max(p['zipCount'] for p in periods)
        output['states'][state] = periods
        for p in periods:
            before = next((v for v in old if v['from'] == p['from']), old[-1] if old else None)
            delta = sum(len(groups[g][2]) for g, rates in p['rates'].items()
                        if before and before['rates'].get(g) != rates)
            if before:
                removed = sum(len(groups[g][2]) for g in before['rates'] if g not in p['rates'])
                if removed:
                    print(f'::warning::{state} drops {removed} previously mapped ZIPs')
            expiry = datetime.fromisoformat(p['sourceUpdatedAt']) + timedelta(seconds=LIMIT)
            if expiry <= now + timedelta(days=14) and not any(
                    q['from'] >= str(now.date()) and q['from'] <= str(expiry.date()) for q in periods):
                print(f'::warning::{state} expires {expiry.date()}. Check for a coverage gap.')
            print(f"{state} {p['from']} until {p['until'] or 'expiry'} | source {p['sourceUpdatedAt']} | "
                  f"{p['zipCount']} ZIPs, {delta} changed, {p['sha256'][:12]}")
    require(total >= 1000, 'Insufficient fresh coverage')
    return output


def save(output, data):
    output = output.absolute()
    require(output.resolve() != BASE.resolve(), 'Do not overwrite the ZIP index')
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as tmp:
        name = Path(tmp.name)
    try:
        name.write_text(json.dumps(data, indent=2, sort_keys=True) + '\n')
        os.replace(name, output)
    finally:
        name.unlink(missing_ok=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    old = json.loads(SNAPSHOT.read_text()) if SNAPSHOT.exists() else {}
    save(args.output, build(json.loads(BASE.read_text()), old, datetime.now(UTC)))
