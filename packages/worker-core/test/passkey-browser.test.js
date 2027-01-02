import assert from 'node:assert/strict';
import test from 'node:test';
import { createPasskeyClient } from '@dustwave/worker-core/passkey-browser';

function tab(values = new Map()) {
  const localStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  return Object.assign(new EventTarget(), { localStorage, crypto, document: new EventTarget(), setTimeout, clearTimeout });
}

test('logout only locks matching tabs, keeps credentials out of storage and reports server failures', async () => {
  const values = new Map();
  const browser = tab(values);
  const sibling = tab(values);
  const calls = [];
  const request = async path => { calls.push(path); throw new Error('offline'); };
  const create = (scope, browser) => createPasskeyClient({ scope, browser, request });
  const app = create('first', browser);
  const locked = [];
  const stop = [
    app.watch(() => locked.push('self')),
    create('first', sibling).watch(() => locked.push('sibling')),
    create('second', sibling).watch(() => locked.push('second'))
  ];
  await assert.rejects(app.logout(), /offline/);
  assert.deepEqual(calls, ['/logout']);
  assert.deepEqual([...values.keys()], ['first.sign-out']);
  browser.dispatchEvent(new Event('pageshow'));
  sibling.dispatchEvent(new Event('storage'));
  sibling.dispatchEvent(new Event('pageshow'));
  assert.deepEqual(locked, ['sibling']);
  for (const unsubscribe of stop) unsubscribe();
  values.clear();
  sibling.dispatchEvent(new Event('storage'));
  assert.deepEqual(locked, ['sibling']);
});

test('interrupted authentication cannot finish after a sign-out signal', async () => {
  const browser = tab();
  let listener;
  browser.BroadcastChannel = class {
    addEventListener(_, fn) { listener = fn; }
    close() { listener = null; }
  };
  const calls = [];
  const app = createPasskeyClient({
    scope: 'app', browser,
    request: async path => { calls.push(path); return {}; },
    webauthn: { async startAuthentication() { listener(); return {}; } }
  });
  let locks = 0;
  const stop = app.watch(() => locks++);
  await app.authorize('login');
  assert.equal(locks, 1);
  assert.deepEqual(calls, ['/login/options']);
  stop();
  assert.equal(listener, null);
});

test('only valid unexpired status opens the app, recheck on resume and remove listeners on teardown', async () => {
  const browser = tab();
  const state = { state: 'open' };
  const app = createPasskeyClient({ scope: 'example', browser, request: async () => state });
  await assert.rejects(app.status());
  state.expires = 1;
  assert.deepEqual(await app.status(), { state: 'locked' });
  state.expires = Math.floor(Date.now() / 1000) + 60;
  assert.deepEqual(await app.status(), state);
  let checks = 0;
  const stop = app.watchOpen(state.expires, assert.fail, () => checks++);
  browser.document.dispatchEvent(new Event('visibilitychange'));
  browser.dispatchEvent(new Event('pageshow'));
  stop();
  browser.dispatchEvent(new Event('pageshow'));
  assert.equal(checks, 2);
});
