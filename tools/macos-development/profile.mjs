import assert from 'node:assert/strict';

// Validate facts from codesign and the embedded profile without logging identifiers.
export function checkProfile(facts, now = Date.now(), { requireExplicit = false } = {}) {
  assert.ok(facts.development, 'Expected an Apple Development signature');
  assert.ok(facts.platform.includes('OSX'), 'Expected a Mac profile');
  assert.ok(Date.parse(facts.expiration) > now, 'Profile expired or invalid');
  assert.ok(facts.device && facts.devices.includes(facts.device), 'Profile does not cover this Mac');
  assert.ok(facts.team && facts.teams.includes(facts.team), 'Wrong signing team');
  assert.ok(facts.certificateMatches, 'Signing certificate missing from profile');
  assert.ok(facts.bundle && facts.prefixes.some(prefix => facts.appID === prefix + '.' + facts.bundle),
    'App identifier does not match the bundle');
  const pattern = facts.pattern;
  assert.ok(pattern === facts.appID || (pattern.endsWith('.*') && pattern.indexOf('*') === pattern.length - 1
    && facts.appID.startsWith(pattern.slice(0, -1))), 'Profile does not allow this app identifier');
  if (requireExplicit) {
    assert.ok(pattern === facts.appID && !pattern.includes('*'), 'Expected an explicit App ID in the embedded profile');
  }
}
