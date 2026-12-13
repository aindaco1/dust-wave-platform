import test from 'node:test';
import assert from 'node:assert/strict';
import { randomToken } from '../src/crypto.js';
import { createBrowserKey, signBrowserChallenge, verifyBrowserProof, validBrowserKey } from '../src/browser-proof.js';
import { readSessionCookie } from '../src/session-security.js';

test('a proof only works for the enrolled browser and exact challenge', async () => {
  const key = await createBrowserKey();
  const challenge = randomToken();
  assert.equal(key.privateKey.extractable, false);
  assert.equal(await validBrowserKey(key.publicKey), true);
  const signature = await signBrowserChallenge(structuredClone(key.privateKey), challenge);
  assert.equal(await verifyBrowserProof(key.publicKey, challenge, signature), true);
  assert.equal(await verifyBrowserProof(key.publicKey, randomToken(), signature), false);
  assert.equal(await verifyBrowserProof((await createBrowserKey()).publicKey, challenge, signature), false);
  for (const bad of ['', null, 'a'.repeat(87), key.publicKey + 'x']) {
    assert.equal(await validBrowserKey(bad), false);
    assert.equal(await verifyBrowserProof(bad, challenge, signature), false);
    assert.equal(await verifyBrowserProof(key.publicKey, challenge, bad), false);
    assert.equal(await verifyBrowserProof(key.publicKey, bad, signature), false);
  }
});

test('a session cookie must be unambiguous', () => {
  assert.equal(readSessionCookie('id2=9; id=one%2Btwo; pid=2', 'id'), 'one+two');
  assert.equal(readSessionCookie(undefined, 'id'), undefined);
  assert.equal(readSessionCookie('id=one; id=two', 'id'), null);
  assert.equal(readSessionCookie('id=%zz', 'id'), null);
});
