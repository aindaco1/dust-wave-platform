import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { createD1TestAdapter } from '@dustwave/test-core/sqlite-d1';
import { base64urlEncode, sha256Hex } from '@dustwave/worker-core/crypto';
import { createPasskeySession } from '@dustwave/worker-core/passkey-session';
import { createD1PasskeyStore, passkeySchema, passkeyApprovalSql } from '@dustwave/worker-core/passkey-d1';

const ownerHash = await sha256Hex('fixture-owner');
const other = await sha256Hex('other-owner');
const origin = 'https://one.example.test';
const cookieName = '__Host-one';
const id = 'fixture';
const response = { id };
const publicKey = new Uint8Array([255, 1, 2, 3]);
const cookie = (reply, name) => reply.headers.getSetCookie().find(line => line.startsWith(name + '=')).split(';')[0];

// Stub only the WebAuthn boundary. Consumers test actual ceremonies with a virtual authenticator.
function fixture(t) {
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec('PRAGMA foreign_keys=ON;' + passkeySchema('one') + passkeySchema('two'));
  const db = createD1TestAdapter(sql);
  const store = createD1PasskeyStore(db, 'one');
  const webauthn = {
    async generateRegistrationOptions(options) { return { ...options, challenge: 'registration' }; },
    async generateAuthenticationOptions(options) { return { ...options, challenge: 'authentication' }; },
    async verifyRegistrationResponse(args) {
      assert.equal(args.expectedChallenge, 'registration');
      assert.equal(args.expectedOrigin, origin);
      assert.equal(args.expectedRPID, 'one.example.test');
      assert.equal(args.requireUserVerification, true);
      return { verified: true, registrationInfo: { userVerified: true, credential: { id, publicKey, counter: 0 } } };
    },
    async verifyAuthenticationResponse(args) {
      assert.equal(args.expectedChallenge, 'authentication');
      assert.equal(args.expectedOrigin, origin);
      assert.equal(args.expectedRPID, 'one.example.test');
      assert.equal(args.requireUserVerification, true);
      assert.deepEqual(args.credential.publicKey, publicKey);
      return { verified: true, authenticationInfo: { userVerified: true, newCounter: args.credential.counter + 1 } };
    }
  };
  const config = { origin, cookieName, ownerHash, rpName: 'Test', userName: 'Account', store, webauthn };
  const call = (action, cookies = '', payload = {}, overrides = {}, headers = {}) => {
    const app = createPasskeySession({ ...config, ...overrides });
    const request = new Request((overrides.origin ?? origin) + '/session', {
      method: action === 'status' ? 'GET' : 'POST',
      headers: { Cookie: cookies, Origin: overrides.origin ?? origin, ...headers },
      body: action === 'status' ? undefined : JSON.stringify(payload)
    });
    return app.handle(request, action);
  };
  async function pair() {
    const result = await call('pair');
    const { code } = await result.json();
    assert.match(code, /^[a-f0-9]{24}$/);
    const proof = cookie(result, cookieName + '-proof');
    assert.equal(sql.prepare(passkeyApprovalSql('one', code, other)).run().changes, 0);
    assert.equal(sql.prepare(passkeyApprovalSql('one', code, ownerHash)).run().changes, 1);
    assert.equal(sql.prepare(passkeyApprovalSql('one', code, ownerHash)).run().changes, 0);
    return proof;
  }
  async function enroll() {
    const proof = await pair();
    const options = await (await call('register/options', proof)).json();
    assert.deepEqual(options.authenticatorSelection, { residentKey: 'required', userVerification: 'required' });
    assert.equal(options.rpID, 'one.example.test');
    assert.equal((await call('register/options', proof)).status, 403);
    const result = await call('register/finish', proof, response);
    assert.equal(result.status, 204);
    assert.equal((await call('register/finish', proof, response)).status, 403);
    assert.match(result.headers.getSetCookie()[1], /Path=\/; HttpOnly; SameSite=Strict; Max-Age=43200; Secure/);
    return cookie(result, cookieName);
  }
  return { sql, db, store, config, call, pair, enroll };
}

test('one-use approval, independent app and owner isolation, independent browser logout and revocation', async t => {
  const { sql, db, call, enroll, config } = fixture(t);
  assert.deepEqual(await (await call('status')).json(), { state: 'setup' });
  assert.equal((await call('login/options')).status, 403);
  const session = await enroll();
  const state = async (value, overrides) => (await (await call('status', value, {}, overrides)).json()).state;
  assert.equal(await state(session), 'open');
  assert.equal(await state(session, { ownerHash: other }), 'setup');
  const second = { origin: 'https://two.example.test', cookieName: '__Host-two', store: createD1PasskeyStore(db, 'two') };
  const copied = session.replace(cookieName, second.cookieName);
  assert.equal(await state(copied, second), 'setup');
  assert.equal((await call('logout', copied, {}, second)).status, 204);
  assert.equal(await state(session), 'open');
  const { expiry } = createPasskeySession(config);
  assert.equal(await expiry(new Request(second.origin, { headers: { Cookie: session } })), null);
  assert.equal(await expiry(new Request(origin, { headers: { Cookie: session + '; ' + session } })), null);
  const login = await call('login/options');
  assert.equal((await login.json()).userVerification, 'required');
  const proof = cookie(login, cookieName + '-proof');
  const valid = { ...response, response: { userHandle: base64urlEncode(new TextEncoder().encode(ownerHash.slice(0, 48))) } };
  const results = await Promise.all([call('login/finish', proof, valid), call('login/finish', proof, valid)]);
  assert.deepEqual(results.map(r => r.status).sort(), [204, 403]);
  const another = cookie(results.find(r => r.ok), cookieName);
  const result = await call('logout', session);
  assert.equal(result.status, 204);
  assert.equal(result.headers.has('Location'), false);
  assert.equal(result.headers.getSetCookie().length, 2);
  assert.equal(await state(session), 'locked');
  assert.equal(await state(another), 'open');
  sql.exec('DELETE FROM one_passkeys');
  assert.equal(await state(another), 'setup');
  assert.equal(sql.prepare('SELECT count(*) AS n FROM one_sessions').get().n, 0);
});

test('challenges expire, cannot cross users or operations and fail closed on bad verification', async t => {
  const { call, sql, pair, enroll, config, store } = fixture(t);
  const approved = await pair();
  assert.equal((await call('register/options', approved, {}, { ownerHash: other })).status, 403);
  assert.equal((await call('register/options', approved)).status, 200);
  assert.equal((await call('register/finish', approved, { id: 'different' })).status, 403);
  const session = await enroll();
  assert.equal(await store.advance(ownerHash, id, 12, 13), false);
  assert.equal(await store.add(other, id, 'AA', 0), false);
  const challenge = async () => cookie(await call('login/options'), cookieName + '-proof');
  const stale = await challenge();
  sql.exec('UPDATE one_challenges SET expires=0; UPDATE one_sessions SET expires=0');
  assert.equal((await call('login/finish', stale, response)).status, 403);
  assert.equal((await (await call('status', session)).json()).state, 'locked');
  const proof = await challenge();
  assert.equal((await call('register/finish', proof, response)).status, 403);
  assert.equal((await call('login/finish', proof, { id, response: { userHandle: 'wrong' } })).status, 403);
  assert.equal((await call('login/finish', proof, response)).status, 403);
  assert.equal((await call('login/finish', await challenge(), { id, data: 'x'.repeat(65536) })).status, 403);
  for (const verifyAuthenticationResponse of [
    async () => { throw new Error('untrusted response'); },
    async () => ({ verified: true, authenticationInfo: { userVerified: false, newCounter: 1 } })
  ]) {
    const webauthn = { ...config.webauthn, verifyAuthenticationResponse };
    assert.equal((await call('login/finish', await challenge(), response, { webauthn })).status, 403);
  }
  assert.equal(sql.prepare('SELECT count(*) AS n FROM one_sessions').get().n, 0);
});

test('invalid policies, ambiguous approval codes, incorrect origins and method changes are denied', async t => {
  const { config, call, sql } = fixture(t);
  for (const override of [{ origin: 'http://example.test' }, { origin: origin + '/path' },
    { cookieName: 'ordinary' }, { cookieName: '__Host-one-proof' }, { ownerHash: '' }, { sessionSeconds: -1 }]) {
    assert.throws(() => createPasskeySession({ ...config, ...override }));
  }
  assert.throws(() => passkeySchema('bad;name'));
  assert.throws(() => passkeyApprovalSql('one', 'bad'));
  for (const headers of [{ Origin: '' }, { Origin: 'https://other.example.test' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.equal((await call('pair', '', {}, {}, headers)).status, 403);
  }
  assert.equal((await createPasskeySession(config).handle(new Request(origin), 'logout')).status, 403);
  const result = await call('pair');
  const { code } = await result.json();
  sql.prepare("INSERT INTO one_challenges VALUES(?,?,'pending',NULL,unixepoch()+30)").run(code+'x', other);
  assert.equal(sql.prepare(passkeyApprovalSql('one', code)).run().changes, 0);
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
});
