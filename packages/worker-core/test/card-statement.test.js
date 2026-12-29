import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cardStatementFields, cardStatementSettings, normalizeCardSuffix, readCardPrefix,
  suggestCardName
} from '../src/card-statement.js';

test('card names fit the prefix, fold accents and only add a brand when it fits', () => {
  assert.equal(cardStatementSettings('TEN LETTER').maxLength, 10);
  assert.equal(cardStatementSettings('AC').maxLength, 18);
  assert.equal(cardStatementSettings('').maxLength, 10);
  assert.equal(suggestCardName('El Río', 'THE CLUB'), 'ELRIO-CLUB');
  assert.equal(suggestCardName('Garden', 'THE CLUB'), 'GARDENCLUB');
  assert.equal(suggestCardName('Garden', 'THE CLUB', 11), 'GARDEN-CLUB');
  assert.equal(suggestCardName('Longer than ten', 'CLUB'), 'LONGERTHAN');
  assert.equal(suggestCardName('123', 'CLUB'), 'CLUB');
  assert.equal(suggestCardName('Club', 'CLUB'), 'CLUB');
  assert.equal(suggestCardName('Studio'), 'STUDIO');
});

test('manual suffixes have one normalized representation, blank leaves Stripe untouched', () => {
  assert.deepEqual(cardStatementFields('  My store  '), { statement_descriptor_suffix: 'MY STORE' });
  for (const invalid of [123, '123', 'BAD*NAME', 'A'.repeat(19), 'A/B', 'A\nB', 'ß']) {
    assert.equal(normalizeCardSuffix(invalid), null);
    assert.deepEqual(cardStatementFields(invalid), {});
  }
  assert.equal(normalizeCardSuffix('1234567890A', 10), null);
  assert.equal(normalizeCardSuffix('   '), '');
  assert.deepEqual(cardStatementFields(''), {});
  assert.deepEqual(cardStatementFields(), {});
});

test('each account read uses its own key and version and exposes only the prefix', async () => {
  const fetchImplementation = async (url, init) => {
    assert.equal(url, 'https://api.stripe.com/v1/account');
    assert.equal(init.method, 'GET');
    assert.equal(init.headers['Stripe-Version'], 'fixture-version');
    assert.ok(init.signal instanceof AbortSignal);
    const prefix = init.headers.Authorization === 'Bearer first' ? 'NEW' : null;
    return Response.json({ email: 'private@example.org', settings: {
      card_payments: { statement_descriptor_prefix: prefix },
      payments: { statement_descriptor: 'LONG STORE NAME' }
    } });
  };
  const options = { fetchImplementation, stripeVersion: 'fixture-version' };
  assert.equal(await readCardPrefix('first', options), 'NEW');
  assert.equal(await readCardPrefix('second', options), 'LONG STORE');
  assert.equal(await readCardPrefix('', options), '');
  for (const fetchImplementation of [
    () => new Response(null, { status: 403 }),
    () => { throw new Error('unavailable'); },
    () => new Response('invalid JSON'),
    () => Response.json({ settings: {} })
  ]) assert.equal(await readCardPrefix('key', { fetchImplementation }), '');
});
