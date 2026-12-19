import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import '../src/share-links-browser.js';
import '../src/share-bar-browser.js';

const { mount, enhanceLinks, share } = globalThis.DustWaveShareBar;
const data = { title: 'A & B', url: 'https://example.org/es/book/' };
const icons = '/local/icons.svg';

test('a share bar reuses ordinary links and keeps localized and untrusted labels as text', () => {
  const { document } = parseHTML('<section hidden><a data-network="x">X</a></section>');
  const host = document.querySelector('section');
  const x = host.firstChild;
  mount(host, data, { icons, labels: { share: 'Compartir <b>', shareOn: 'Enviar a %{network}' } });
  assert.equal(host.hidden, false);
  assert.equal(host.querySelector('[data-native]').textContent, 'Compartir <b>');
  assert.equal(host.querySelector('b'), null);
  assert.equal(host.querySelector('[data-mastodon]').getAttribute('aria-label'), 'Enviar a Mastodon');
  assert.equal(host.querySelector('[data-network=x]'), x);
  assert.equal(host.querySelectorAll('a').length, 7);
  assert.equal(host.querySelector('use').getAttribute('href'), icons + '#share');
  assert.equal(new URL(x.getAttribute('href')).searchParams.get('url'), data.url);
  mount(host, { ...data, url: data.url + '?filter=a' }, { icons, inline: true });
  assert.equal(host.querySelectorAll('.dw-share-bar').length, 1);
  assert.equal(host.querySelectorAll('form').length, 1);
  assert.equal(host.querySelector('dialog'), null);
  assert.equal(new URL(x.getAttribute('href')).searchParams.get('url'), data.url + '?filter=a');
});

test('a compact server-rendered subset retains fallback icons and the supplied attribution', () => {
  const { document } = parseHTML('<nav><a data-channel="sms">SMS</a><a href="/help">?</a></nav>');
  const nav = document.querySelector('nav');
  enhanceLinks(nav, { ...data, text: 'Join us!', url: data.url + '?ref=demo' }, 'data-channel');
  assert.equal(nav.children.length, 2);
  assert.equal(nav.lastChild.getAttribute('href'), '/help');
  assert.equal(new URL(nav.firstChild.getAttribute('href')).searchParams.get('body'), 'Join us! ' + data.url + '?ref=demo');
});

test('native cancellation leaves the clipboard alone and a rejected handoff falls back', async t => {
  const calls = [];
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
  t.after(() => delete globalThis.navigator);
  navigator.share = t.mock.fn(async () => {});
  const copy = () => calls.push('copy');
  const done = () => calls.push('done');
  await share(data, copy, done);
  navigator.share.mock.mockImplementation(async () => { throw new DOMException('Canceled', 'AbortError'); });
  await share(data, copy, done);
  navigator.share.mock.mockImplementation(async () => { throw new Error('Blocked'); });
  await share(data, copy, done);
  assert.deepEqual(calls, ['done', 'copy']);
});

test('a compact trigger opens one sheet with selected destinations and the current URL', () => {
  const { document } = parseHTML('<section hidden></section>');
  const host = document.querySelector('section');
  const opts = { icons, compact: true, destinations: ['bluesky', 'email'], labels: { share: 'Compartir', close: 'Cerrar' } };
  for (const url of [data.url, data.url + '#clip-uno']) {
    mount(host, { ...data, url }, opts);
    const trigger = host.querySelector('[data-share-open]');
    assert.equal(trigger.textContent, 'Compartir');
    assert.equal(host.querySelectorAll('dialog').length, 1);
    const sheet = host.querySelector('dialog');
    sheet.showModal = () => { sheet.open = true; };
    let restored = false;
    trigger.focus = () => { restored = true; };
    sheet.close = () => {
      sheet.open = false;
      sheet.dispatchEvent(new document.defaultView.Event('close'));
    };
    trigger.click();
    assert.ok(sheet.open);
    assert.equal(sheet.querySelectorAll('a').length, 2);
    assert.equal(sheet.querySelector('[data-mastodon]'), null);
    assert.equal(new URL(sheet.querySelector('[data-network=email]').getAttribute('href')).searchParams.get('body'), data.title + ' ' + url);
    sheet.querySelector('[aria-label=Cerrar]').click();
    assert.equal(sheet.open, false);
    assert.ok(restored);
  }
});

test('manual copy fallback receives only the supplied URL', async t => {
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
  t.after(() => delete globalThis.navigator);
  const results = [];
  await globalThis.DustWaveShareBar.copyLink(data.url, () => assert.fail('no clipboard'), url => results.push(url));
  assert.deepEqual(results, [data.url]);
});

test('Instagram is opt-in and compact destination order ignores duplicates and unknown keys', () => {
  const { document } = parseHTML('<html lang="es"><body><section></section></body></html>');
  const host = document.querySelector('section');
  mount(host, data, { icons });
  assert.equal(host.querySelector('[data-instagram]'), null);
  mount(host, data, { icons, compact: true, image: true, destinations: ['email', 'instagram', 'invalid', 'x', 'email'] });
  const bar = host.querySelector('.dw-share-bar');
  assert.equal(bar.children.length, 5);
  assert.equal(bar.children[1].dataset.network, 'email');
  assert.equal(bar.children[2].getAttribute('aria-label'), 'Preparar imagen para Instagram');
  assert.equal(bar.children[3].dataset.network, 'x');
  assert.ok(bar.lastChild.hasAttribute('data-copy'));
});

test('artwork respects the site typeface, removes repeated brand names and keeps referral data out of pixels', async t => {
  const { document } = parseHTML('<html lang="en"><body><section></section></body></html>');
  const host = document.querySelector('section');
  const texts = [];
  const ctx = { fillRect() {}, fillText(value) { texts.push(value); }, measureText: value => ({ width: value.length * 32 }) };
  const create = document.createElement.bind(document);
  document.createElement = tag => {
    const node = create(tag);
    if (tag === 'dialog') node.showModal = () => { node.open = true; };
    if (tag === 'canvas') Object.assign(node, { getContext: () => ctx, toBlob: resolve => resolve(new Blob()) });
    return node;
  };
  const previous = globalThis.getComputedStyle;
  t.after(() => { if (previous) globalThis.getComputedStyle = previous; else delete globalThis.getComputedStyle; });
  globalThis.getComputedStyle = () => ({ fontFamily: 'Editorial', fontWeight: '400', textTransform: 'uppercase' });
  mount(host, { title: 'The Sea — Studio', url: data.url + '?ref=foo' }, { icons, image: { brand: 'Studio' } });
  await host.querySelector('[data-instagram]').onclick();
  const [story, post] = host.querySelectorAll('.dw-share-formats button');
  const canvas = host.querySelector('canvas');
  assert.deepEqual(texts, ['STUDIO', 'THE SEA', 'example.org']);
  assert.equal(story.getAttribute('aria-pressed'), 'true');
  assert.equal(canvas.height, 1920);
  await post.onclick();
  assert.equal(canvas.height, 1350);
  assert.equal(host.querySelector('small').hidden, true);
  assert.equal(post.getAttribute('aria-pressed'), 'true');
  assert.equal(host.querySelector('[data-save]').disabled, false);
});
