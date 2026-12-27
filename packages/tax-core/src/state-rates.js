// Join to the reviewed ZIP crosswalk by the entire authority set. Never blend
// state totals with rates from the legacy dump. An absent match means fallback.
const zones = {
  AZ: ['Phoenix'], CA: ['Los_Angeles'], FL: ['New_York', 'Chicago'], GA: ['New_York'],
  IL: ['Chicago'], KS: ['Chicago', 'Denver'], MO: ['Chicago'], NY: ['New_York']
};
const formatters = new Map();
function localDate(zone, now) {
  if (!formatters.has(zone)) {
    formatters.set(zone, new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/' + zone }));
  }
  return formatters.get(zone).format(now);
}

export function resolveStateRate(data, editions, ids, now) {
  const places = ids.map(id => data.authorities[id]);
  const state = places[0]?.state;
  if (!zones[state] || places.some(place => place?.state !== state) || data.excludedStates.includes(state) ||
      places.filter(p => p.type === 'state').length !== 1 ||
      ['county', 'city'].some(type => places.filter(p => p.type === type).length > 1)) return null;
  if (editions.schemaVersion !== 1 || editions.baseSha256 !== data.sha256) return null;
  // On a split-zone transition, wait until the new date applies statewide.
  const dates = zones[state].map(zone => localDate(zone, now));
  const periods = editions.states[state] || [];
  const active = periods.filter(p => dates.every(day => p.from <= day && (!p.until || day < p.until)));
  if (active.length !== 1) return null;
  const { sourceUpdatedAt, sha256, rates, files } = active[0];
  const updated = Date.parse(sourceUpdatedAt);
  if (!/^[a-f0-9]{64}$/.test(sha256) || !Number.isFinite(updated) || updated !== Math.min(...files.map(f => Date.parse(f.updated))) ||
      files.some(f => Date.parse(f.updated) > now) || now < updated || now >= updated + 90 * 86400000) return null;
  const parts = rates[ids.join('.')];
  const count = state === 'NY' ? 3 : state === 'FL' ? 2 : 1;
  if (parts?.length !== count || parts.some(r => !Number.isSafeInteger(r) || r < 0)) return null;
  const ratePartsPerMillion = parts.reduce((total, r) => total + r, 0);
  if (ratePartsPerMillion < 10000 || ratePartsPerMillion > 250000) return null;
  const county = places.find(p => p.type === 'county');
  const place = places.find(p => p.type === 'city') || county;
  const stateName = places.find(p => p.type === 'state').name;
  const components = [];
  const add = (type, label, rate) => { if (rate > 0) components.push({ type, label, state, rate }); };
  if (count === 1) {
    // Combined tables do not establish a component-by-component allocation.
    add('combined', stateName + ' combined rate', parts[0]);
  } else {
    add('state', stateName, parts[0]);
    if (state === 'NY') add('district', 'Metropolitan Commuter Transportation District', parts[1]);
    const nyc = state === 'NY' && ['New York', 'Kings', 'Bronx', 'Queens', 'Richmond']
      .some(name => county?.name === name + ' County');
    add(nyc ? 'city' : place.type, nyc ? 'New York City' : place.name, parts.at(-1));
  }
  return { state, ratePartsPerMillion, components, dataVersion: 'state-' + state + ':' + sha256, sourceUpdatedAt };
}
