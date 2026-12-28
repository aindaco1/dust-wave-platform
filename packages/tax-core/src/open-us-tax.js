// Conservative ZIP-level adapter. Data licensing/provenance: data/open-us-tax.NOTICE.
// This is a general-rate estimate, not an address geocoder or a taxability/nexus engine.
import snapshot from '../data/open-us-tax.json' with { type: 'json' };
import editions from '../data/state-rates.json' with { type: 'json' };
import { resolveStateRate } from './state-rates.js';

export function resolveOpenUsTax(postalCode, { data = snapshot, now = Date.now(),
    stateData = data === snapshot ? editions : null } = {}) {
  if (data.schemaVersion !== 1 || !Number.isFinite(now)) return null;
  const today = new Date(now).toISOString().slice(0, 10);
  const zip = String(postalCode || '').match(/^(\d{5})(?:-\d{4})?$/)?.[1];
  if (!zip) return null;
  const ids = data.zipCodes[zip] || [];
  if (stateData) {
    const local = resolveStateRate(data, stateData, ids, now, zip);
    if (local) return local;
    // A geographic veto must also block an older, still-fresh legacy rate.
    const previousState = data.authorities[ids[0]]?.state;
    if (stateData.states?.[previousState]?.some(p => p.excludedZips?.includes(zip))) return null;
  }
  if (!ids.length) return null;
  const updated = Date.parse(data.sourceUpdatedAt);
  if (!data.sourceUpdatedAt ||
      !Number.isFinite(updated) || now < updated || now >= updated + 90 * 86400000) return null;
  const components = [];
  for (const id of ids) {
    const authority = data.authorities[id];
    if (!authority) return null;
    const active = authority.rates.filter(([rate, from, to]) => from <= today && (!to || to >= today));
    if (active.length !== 1) return null;
    const rate = active[0][0];
    if (!Number.isSafeInteger(rate) || rate < 0 || rate > 250000) return null;
    components.push({ state: authority.state, label: authority.name, type: authority.type, rate });
  }
  // Never choose the most common city/county or add competing jurisdictions together.
  const positive = components.filter((entry) => entry.rate > 0);
  if (new Set(components.map((entry) => entry.state)).size !== 1 ||
      components.filter((entry) => entry.type === 'state').length !== 1 ||
      ['county', 'city'].some((type) => positive.filter((entry) => entry.type === type).length > 1) ||
      !positive.some((entry) => entry.type !== 'state')) return null;
  // In these SST states the city rate already includes the county portion.
  if (['TN', 'WA'].includes(components[0].state) &&
      positive.some((entry) => entry.type === 'city') && positive.some((entry) => entry.type === 'county')) return null;
  const ratePartsPerMillion = positive.reduce((sum, entry) => sum + entry.rate, 0);
  if (ratePartsPerMillion > 250000) return null;
  return { state: components[0].state, ratePartsPerMillion, components: positive,
    dataVersion: `${data.release}:${data.sha256}`, sourceUpdatedAt: data.sourceUpdatedAt };
}

export function buildOpenUsTaxQuote({ destination, subtotalCents, shippingCents = 0, directCharge = true, now = Date.now() }) {
  if (destination?.country !== 'US') return null;
  const local = resolveOpenUsTax(destination.postalCode, { now });
  if (!local || (destination.state && destination.state !== local.state)) return null;
  const taxableSubtotalCents = Math.max(0, Number(subtotalCents) || 0);
  // Without line items we cannot apply per-article caps. Stay below every
  // supported local limit, even when a multi-item order might qualify.
  if ((local.state === 'AK' && taxableSubtotalCents > 50000) ||
      (local.state === 'TN' && taxableSubtotalCents > 30000)) return null;
  let cumulativeRate = 0, allocatedTaxCents = 0;
  const breakdown = local.components.map((entry) => {
    cumulativeRate += directCharge ? entry.rate : 0;
    const cumulativeTaxCents = Math.round(taxableSubtotalCents * cumulativeRate / 1_000_000);
    const taxCents = cumulativeTaxCents - allocatedTaxCents;
    allocatedTaxCents = cumulativeTaxCents;
    return { label: entry.label, rate: directCharge ? entry.rate / 1_000_000 : 0,
      taxableSubtotalCents, taxableShippingCents: 0, taxCents };
  });
  return { provider: 'open_us', source: local.dataVersion.startsWith('state-')
    ? 'state_agency_zip_snapshot' : 'opensalestax_zip_snapshot', estimated: true, coverage: 'zip_local',
    dataVersion: local.dataVersion, sourceUpdatedAt: local.sourceUpdatedAt,
    taxCents: allocatedTaxCents, effectiveRate: directCharge ? local.ratePartsPerMillion / 1_000_000 : 0,
    taxableSubtotalCents, taxableShippingCents: 0, shippingTaxed: false, destination,
    jurisdiction: { country: 'US', state: local.state, postalCode: destination.postalCode, type: 'zip_local' },
    shippingCents: Math.max(0, Number(shippingCents) || 0), breakdown };
}
