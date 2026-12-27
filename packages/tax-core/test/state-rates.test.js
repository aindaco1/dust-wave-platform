import test from 'node:test';
import assert from 'node:assert/strict';
import base from '../data/open-us-tax.json' with { type: 'json' };
import editions from '../data/state-rates.json' with { type: 'json' };
import { resolveOpenUsTax, buildOpenUsTaxQuote } from '../src/open-us-tax.js';

const day = 86400000;
const current = Date.parse('2026-12-27T12:00Z');
const next = Date.parse('2027-01-01T12:00Z');

test('state agency totals replace a combined rate without stacking old local components', () => {
  const cases = [['10467-1234', 88750], ['60601', 105000], ['90210', 102500], ['86047', 84300]];
  for (const [zip, expected] of cases) {
    assert.equal(resolveOpenUsTax(zip, { now: current })?.ratePartsPerMillion, expected);
  }
  assert.deepEqual(resolveOpenUsTax('10467', { now: current }).components.map(c => c.rate), [40000, 3750, 45000]);
  const quote = buildOpenUsTaxQuote({ destination: { country: 'US', state: 'CA', postalCode: '90210' },
    now: current, subtotalCents: 2500, shippingCents: 955 });
  assert.equal(quote.source, 'state_agency_zip_snapshot');
  assert.equal(quote.estimated, true);
  assert.equal(quote.taxCents, 256);
  assert.equal(quote.breakdown.reduce((t, c) => t + c.taxCents, 0), quote.taxCents);
});

test('only an effective, unexpired edition can supply rates, independently of other states', () => {
  const expiry = Date.parse(editions.states.CA[0].sourceUpdatedAt) + 90 * day;
  assert.ok(resolveOpenUsTax('90210', { now: expiry - 1 }));
  assert.equal(resolveOpenUsTax('90210', { now: expiry }), null);
  assert.ok(resolveOpenUsTax('10467', { now: expiry }));
  assert.ok(resolveOpenUsTax('90210', { now: next }));
  assert.equal(resolveOpenUsTax('90210', { now: Date.parse('2027-01-01T07:59:59Z') }), null);
  assert.equal(resolveOpenUsTax('33101', { now: Date.parse('2027-01-01T05:30Z') }), null);
  for (const zip of ['33101', '63005', '30050', '66019']) {
    assert.equal(resolveOpenUsTax(zip, { now: next - day / 2 }), null);
    assert.ok(resolveOpenUsTax(zip, { now: next }));
  }
  for (const zip of ['86047', '75201', '80205', '87048', '90022', '98101']) {
    assert.equal(resolveOpenUsTax(zip, { now: next }), null);
  }
});

test('bad, ambiguous and mismatched editions fail closed', () => {
  for (const corrupt of [
    (d, p) => { p.sourceUpdatedAt = 'invalid'; },
    (d, p) => { p.sourceUpdatedAt = '2027-01-15T00:00:00Z'; },
    (d, p) => { p.rates[base.zipCodes['10467'].join('.')] = [40000, 3750, 260000]; },
    d => { d.states.NY.push(d.states.NY[0]); },
    d => { d.baseSha256 = ''; }
  ]) {
    const stateData = structuredClone(editions);
    corrupt(stateData, stateData.states.NY[0]);
    assert.equal(resolveOpenUsTax('10467', { now: current, stateData }), null);
  }
});
