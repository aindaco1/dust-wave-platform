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
  for (const zip of ['86047', '75201', '80205', '87048', '90022', '98001', '58854', '05301', '99801', '22314']) {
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

test('each new whole-ZIP rate waits for the quarter and expires at its oldest input', () => {
  for (const [state, zip, rate] of [
    ['AR', '72640', 75000], ['GA', '30002', 80000], ['KS', '66008', 85000],
    ['MN', '55002', 83750], ['ND', '58076', 80000], ['TN', '37406', 92500],
    ['UT', '84011', 74500], ['VT', '05302', 70000], ['WA', '98101', 106600],
    ['WA', '98005', 104100], ['WA', '98220', 89000], ['WI', '53204', 79000], ['WY', '82001', 60000]
  ]) {
    const expiry = Date.parse(editions.states[state][0].sourceUpdatedAt) + 90 * day;
    assert.equal(resolveOpenUsTax(zip, { now: current }), null);
    const local = resolveOpenUsTax(zip + '-0001', { now: next });
    assert.equal(local?.state, state, zip);
    assert.equal(local.ratePartsPerMillion, rate, zip);
    assert.equal(local.components.length, 1);
    assert.equal(resolveOpenUsTax(zip, { now: expiry - 1 })?.ratePartsPerMillion, rate);
    assert.equal(resolveOpenUsTax(zip, { now: expiry }), null);
  }
  assert.equal(resolveOpenUsTax('98001-1000', { now: next }), null);
  assert.equal(resolveOpenUsTax('98101', { now: Date.parse('2027-01-01T07:59:59Z') }), null);
  assert.equal(resolveOpenUsTax('37406', { now: Date.parse('2027-01-01T05:30Z') }), null);
  assert.equal(buildOpenUsTaxQuote({ destination: { country: 'US', state: 'OR', postalCode: '98101' },
    subtotalCents: 10000, now: next }), null);
});

test('December editions stop at year end and subtotal ceilings preserve fallback', () => {
  for (const [zip, rate] of [['99801', 50000], ['99556', 30000], ['22314', 60000], ['23690', 70000]]) {
    assert.equal(resolveOpenUsTax(zip, { now: current })?.ratePartsPerMillion, rate);
    assert.equal(resolveOpenUsTax(zip, { now: next }), null);
  }
  assert.equal(resolveOpenUsTax('99835', { now: current }), null);
  for (const [postalCode, state, now, limit] of [['99556', 'AK', current, 50000], ['37406', 'TN', next, 30000]]) {
    const quote = subtotalCents => buildOpenUsTaxQuote({ destination: { country: 'US', state, postalCode },
      now, subtotalCents });
    assert.equal(quote(limit).coverage, 'zip_local');
    assert.equal(quote(limit + 1), null);
  }
});

test('geographic vetoes apply to individual ZIPs and cannot fall through to an older rate', () => {
  for (const zip of ['61025', '86044', '23185', '99833']) {
    assert.equal(resolveOpenUsTax(zip, { now: current }), null);
  }
  for (const zip of ['82930', '82082', '82701', '65739', '65778', '65729', '65733', '61025']) {
    assert.equal(resolveOpenUsTax(zip, { now: next }), null);
  }
  assert.equal(resolveOpenUsTax('61025', { now: Date.parse('2026-11-27T12:00Z') }), null);
});
