import test from 'node:test';
import assert from 'node:assert/strict';
import { checkProfile } from '../tools/macos-development/profile.mjs';

function fixture() {
  return {
    platform: ['OSX'], devices: ['test-mac'], device: 'test-mac',
    expiration: '2030-01-01T00:00:00Z', team: 'TEAM', teams: ['TEAM'],
    appID: 'PREFIX.test.app', bundle: 'test.app', pattern: 'PREFIX.*',
    prefixes: ['PREFIX'], certificateMatches: true, development: true,
  };
}

test('a development profile can cover matching wildcard and explicit app IDs', () => {
  for (const pattern of ['PREFIX.*', 'PREFIX.test.*', 'PREFIX.test.app']) {
    checkProfile({ ...fixture(), pattern }, Date.UTC(2026, 0));
  }
});

test('an explicit profile check rejects both kinds of wildcard even when the signed ID is exact', () => {
  const verify = changes => checkProfile({ ...fixture(), ...changes }, Date.UTC(2026, 0),
    { requireExplicit: true });
  verify({ pattern: 'PREFIX.test.app' });
  for (const pattern of ['PREFIX.*', 'PREFIX.test.*']) {
    assert.throws(() => verify({ pattern }), /explicit App ID/);
  }
  assert.throws(() => verify({ pattern: 'PREFIX.other.app' }), /does not allow/);
  assert.throws(() => verify({ pattern: 'PREFIX.test.app', certificateMatches: false }),
    /certificate missing/);
});

test('rejects mismatched, unusable and expired profiles', () => {
  for (const mismatch of [
    { platform: ['iOS'] }, { devices: [] }, { device: 'other' }, { expiration: 'invalid' },
    { expiration: '2026-01-01T00:00:00Z' }, { team: 'OTHER' }, { pattern: 'OTHER.*' },
    { pattern: 'PREFIX.test.*.app' }, { appID: 'OTHER.test.app' }, { bundle: 'another' },
    { pattern: 'PREFIX.test.app2' }, { certificateMatches: false }, { development: false },
  ]) {
    assert.throws(() => checkProfile({ ...fixture(), ...mismatch }, Date.UTC(2026, 0)));
  }
});
