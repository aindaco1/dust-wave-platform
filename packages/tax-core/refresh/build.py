"""Create a review candidate without touching worker configuration or the base ZIP index."""
import argparse
import json
import os
import re
import tempfile
from datetime import datetime, timedelta
from functools import partial
from pathlib import Path

from sources import (UTC, LIMIT, alaska, arizona, california, canonical, digest, fetch, florida, illinois,
                     key, midnight, missouri, new_york, require, virginia)
from streamlined import STATES, streamlined

DATA = Path(__file__).resolve().parents[1] / 'data'
BASE = DATA / 'open-us-tax.json'
SNAPSHOT = DATA / 'state-rates.json'
DIRECT = {state: spec[2] for state, spec in STATES.items()} | {'AK': 20}
FEEDS = {'AK': alaska, 'AZ': arizona, 'CA': california, 'FL': florida, 'IL': illinois, 'MO': missouri, 'NY': new_york,
         'VA': virginia, **{state: partial(streamlined, state=state) for state in STATES}}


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


def direct_groups(base, postals, state):
    """A state file supplies the boundary. Independent indexes can only veto it."""
    result = {}
    for z in postals.keys() | base['zipCodes'].keys():
        if z in postals and list(postals[z]) != [state]:
            continue
        if z in base['zipCodes']:
            places = [base['authorities'][i] for i in base['zipCodes'][z]]
            if ({p['state'] for p in places} != {state} or
                    sum(p['type'] == 'state' for p in places) != 1 or
                    any(sum(p['type'] == kind for p in places) > 1 for kind in ('city', 'county'))):
                continue
        result['z' + z] = ('', '', [z])
    return result


def census_counties():
    # Negative evidence only. A Census tabulation area never supplies a rate,
    # creates a ZIP binding or sets the freshness clock.
    url = 'https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt'
    data = fetch(url, 8_000_000)[0]
    require(digest(data) == '3ed41278d637dc249e0323306f68be8a6c234e3090f4de88ef328dee71aeaaaf',
            'Review changed Census geography separately')
    result = {}
    for line in data.decode('utf-8-sig').splitlines()[1:]:
        fields = line.split('|')
        if fields[1]:
            result.setdefault(fields[1], set()).add(fields[9])
    return result


def by_zip(edition, groups):
    excluded = set(edition.get('excludedZips', []))
    return {z: rates for g, rates in edition['rates'].items() for z in groups[g][2] if z not in excluded}


def candidate(state, record, groups, previous, now, blocked=frozenset()):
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
    # A crosswalk key can cover many ZIPs. Veto only the affected members.
    rates = {g: v for g, v in rates.items() if any(z not in blocked for z in groups[g][2])}
    excluded = sorted(z for g in rates for z in groups[g][2] if z in blocked)
    count = sum(len(groups[g][2]) for g in rates) - len(excluded)
    baseline = DIRECT[state] if state in DIRECT else sum(len(g[2]) for g in groups.values())
    minimum = max([baseline] + [old['zipCount'] for old in previous])
    require(count and count * 5 >= minimum * 4, f'{state} lost over 20% of eligible ZIPs ({count}/{minimum})')
    for values in rates.values():
        require(len(values) == {'NY': 3, 'FL': 2}.get(state, 1) and
                all(type(rate) is int and rate >= 0 for rate in values) and
                10000 <= sum(values) <= 250000, 'Invalid general rate')
    result = {'from': str(first), 'until': str(end) if end else None, 'sourceUpdatedAt': updated,
              'files': files, 'zipCount': count, 'rates': rates}
    if excluded:
        result['excludedZips'] = excluded
    result['sha256'] = digest(canonical(result))
    return result


def build(base, previous, now, feeds=FEEDS):
    require(len(base['zipCodes']) >= 1000 and base['schemaVersion'] == 1, 'Incomplete base ZIP index')
    index = digest(canonical([base['zipCodes'], base['authorities']]))
    require(previous.get('indexSha256', index) == index, 'Review ZIP index migration separately')
    output = {'schemaVersion': 1, 'baseSha256': base['sha256'], 'indexSha256': index, 'states': {}}
    postals = json.loads((DATA / "us-postal.json").read_text())["postals"]
    counties = census_counties()
    blocked = {z for z, codes in counties.items() if len({code[:2] for code in codes}) > 1}
    claims, inputs = {}, {}
    for state, feed in feeds.items():
        require(state not in base['excludedStates'], 'Excluded state')
        groups = bindings(base, state)
        if state in DIRECT:
            groups.update(direct_groups(base, postals, state))
        print(f'Checking {state}', flush=True)
        vetoes = set()
        if state in STATES:
            feed = partial(feed, counties=counties, claims=claims)
        if state == 'AK':
            vetoes = {z for z, codes in counties.items() if len(codes) > 1}
        if state == 'VA':
            feed = partial(feed, counties=counties, blocked=vetoes)
        inputs[state] = (groups, list(feed(now.date(), groups)), vetoes)

    # A boundary file may claim a ZIP in another state even when the postal
    # reference lists only one state. Check all claims before emitting any rate.
    total = 0
    for state, (groups, rows, vetoes) in inputs.items():
        old = previous.get('states', {}).get(state, [])
        vetoes.update(blocked)
        vetoes.update(z for z, states in claims.items() if states - {state})
        periods = []
        for row in rows:
            item = candidate(state, row, groups, old, now, vetoes)
            if item:
                periods.append(item)
        if state in STATES and periods:
            # Publishing next quarter early must not remove a live, reviewed edition.
            for prior in old:
                if (str(now.date()) < prior['until'] <= periods[0]['from'] and
                        datetime.fromisoformat(prior['sourceUpdatedAt']) + timedelta(seconds=LIMIT) > now):
                    periods.append(prior)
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
            current = by_zip(p, groups)
            prior = by_zip(before, groups) if before else {}
            delta = sum(prior.get(z) != rates for z, rates in current.items())
            if before:
                removed = len(prior.keys() - current.keys())
                if removed:
                    print(f'::warning::{state} drops {removed} previously mapped ZIPs')
            expiry = datetime.fromisoformat(p['sourceUpdatedAt']) + timedelta(seconds=LIMIT)
            if p['until']:
                expiry = min(expiry, datetime.fromisoformat(p['until']).replace(tzinfo=UTC))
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
