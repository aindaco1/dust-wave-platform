import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const script = readFileSync(new URL('../src/appearance-browser.js', import.meta.url), 'utf8');
const system = '(prefers-color-scheme: dark)';

function openPage(storage, rootTheme = false) {
  const window = new EventTarget();
  Object.defineProperty(window, 'localStorage', { get: storage });
  const document = new EventTarget();
  const sheet = { media: system };
  const media = Object.assign(new EventTarget(), { matches: false });
  window.matchMedia = query => { assert.equal(query, system); return media; };
  const select = { matches: selector => selector === 'select[data-appearance-select]' };
  let button = { closest: selector => selector === 'button[data-appearance-toggle]', setAttribute(name, value) { this[name] = value; } };
  const chrome = {};
  function send(type, target) {
    document.dispatchEvent(Object.defineProperty(new Event(type), 'target', { value: target }));
  }
  document.documentElement = { dataset: {} };
  document.currentScript = { dataset: { appearanceKey: 'workspace-theme' }, hasAttribute: () => rootTheme };
  document.readyState = 'loading';
  let ready = false;
  document.addEventListener('DOMContentLoaded', () => { ready = true; });
  document.querySelector = selector => {
    if (selector.startsWith('link')) return rootTheme ? null : sheet;
    if (selector.startsWith('meta')) return rootTheme ? chrome : null;
    if (!ready) return null;
    return selector.startsWith('button') ? button : select;
  };
  runInNewContext(script, { document, window, getComputedStyle: root => ({ backgroundColor: root.dataset.theme }) });
  function choose(mode) {
    select.value = mode;
    send('change', select);
  }
  return { document, window, sheet, select, choose, chrome, media,
    click: () => send('click', button), pressed: () => button['aria-pressed'],
    replaceButton() { button = { ...button }; }
  };
}

test('restores before parsing the control, scopes changes, and clears an override for System', () => {
  const values = new Map([['workspace-theme', 'dark'], ['other', 'light']]);
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key) };
  const { document, window, sheet, select, choose } = openPage(() => storage);
  assert.equal(sheet.media, 'all');
  assert.equal(document.documentElement.dataset.appearanceReady, undefined);
  document.dispatchEvent(new Event('DOMContentLoaded'));
  assert.equal(select.value, 'dark');
  assert.equal(document.documentElement.dataset.appearanceReady, '');
  choose('light');
  assert.equal(sheet.media, 'not all');
  assert.equal(values.get('workspace-theme'), 'light');
  choose('system');
  assert.equal(sheet.media, system);
  assert.deepEqual([...values], [['other', 'light']]);
  values.set('workspace-theme', 'dark');
  const notify = key => window.dispatchEvent(Object.assign(new Event('storage'), { key, storageArea: storage }));
  notify('other');
  assert.equal(select.value, 'system');
  notify('workspace-theme');
  assert.equal(select.value, 'dark');
  values.clear();
  notify(null);
  assert.equal(select.value, 'system');
  values.set('workspace-theme', 'light');
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  assert.equal(sheet.media, 'not all');
});

test('invalid preferences and unavailable persistence leave the control usable', () => {
  const denied = () => { throw new Error('Storage unavailable'); };
  for (const storage of [denied, () => ({ getItem: () => 'unknown', setItem: denied, removeItem: denied })]) {
    const { document, sheet, select, choose } = openPage(storage);
    document.dispatchEvent(new Event('DOMContentLoaded'));
    assert.equal(select.value, 'system');
    choose('dark');
    assert.equal(sheet.media, 'all');
    choose('system');
    assert.equal(sheet.media, system);
  }
});

for (const rootTheme of [false, true]) {
  test('toggle works across system changes, new headers and tabs with ' + (rootTheme ? 'root colors' : 'a dark sheet'), () => {
    const values = new Map();
    const storage = { getItem: k => values.get(k), setItem: (k, v) => values.set(k, v), removeItem: k => values.delete(k) };
    const { document, window, sheet, media, click, pressed, replaceButton, chrome } = openPage(() => storage, rootTheme);
    const device = dark => { media.matches = dark; media.dispatchEvent(new Event('change')); };
    function check(preference, resolved) {
      const { dataset } = document.documentElement;
      assert.equal(dataset.appearance, preference);
      assert.equal(pressed(), String(resolved === 'dark'));
      assert.equal(values.get('workspace-theme'), preference === 'system' ? undefined : preference);
      if (rootTheme) {
        assert.equal(dataset.theme, resolved);
        assert.equal(chrome.content, resolved);
      } else assert.equal(sheet.media, preference === 'system' ? system : resolved === 'dark' ? 'all' : 'not all');
    }
    document.dispatchEvent(new Event('DOMContentLoaded'));
    check('system', 'light');
    click(); check('dark', 'dark');
    device(true); check('dark', 'dark');
    replaceButton();
    click(); check('light', 'light');
    click(); check('system', 'dark');
    device(false); check('system', 'light');
    values.set('workspace-theme', 'dark');
    window.dispatchEvent(Object.assign(new Event('storage'), { key: 'workspace-theme', storageArea: storage }));
    check('dark', 'dark');
    click(); check('system', 'light');
    values.set('workspace-theme', 'light');
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    check('light', 'light');
  });
}

test('blocked storage still allows switching and returning to system', () => {
  const { document, click, pressed } = openPage(() => { throw Error('Blocked'); });
  document.dispatchEvent(new Event('DOMContentLoaded'));
  click(); assert.equal(pressed(), 'true');
  click(); assert.equal(document.documentElement.dataset.appearance, 'system');
});
