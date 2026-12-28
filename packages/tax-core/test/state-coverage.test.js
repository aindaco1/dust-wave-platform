import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import base from '../data/open-us-tax.json' with { type: 'json' };
import { resolveOpenUsTax } from '../src/open-us-tax.js';

const editions = JSON.parse(readFileSync(process.env.STATE_TAX_CANDIDATE || new URL('../data/state-rates.json', import.meta.url)));
const sha = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const day = 86400000;

test('each reviewed rate and ZIP binding matches the edition digest and coverage', () => {
  assert.equal(editions.baseSha256, base.sha256);
  const groups = new Map();
  for (const [zip, ids] of Object.entries(base.zipCodes)) {
    const key = ids.join('.');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(zip);
  }
  for (const [state, periods] of Object.entries(editions.states)) {
    assert.ok(!base.excludedStates.includes(state));
    for (const { sha256, ...edition } of periods) {
      assert.equal(sha(edition), sha256);
      const now = Math.max(Date.parse(edition.from) + day / 2, ...edition.files.map(f => Date.parse(f.updated)));
      let count = 0;
      for (const [group, values] of Object.entries(edition.rates)) {
        const zips = /^z\d{5}$/.test(group) ? [group.slice(1)] : groups.get(group);
        for (const zip of zips) {
          const result = resolveOpenUsTax(zip, { now, stateData: editions });
          if (edition.excludedZips?.includes(zip)) {
            assert.equal(result, null, zip);
            continue;
          }
          assert.equal(result?.state, state, zip);
          assert.equal(result.dataVersion, 'state-' + state + ':' + sha256);
          assert.equal(result.ratePartsPerMillion, values.reduce((a, b) => a + b));
          count++;
        }
      }
      assert.equal(count, edition.zipCount);
    }
  }
});
