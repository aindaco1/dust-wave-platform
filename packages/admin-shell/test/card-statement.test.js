import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { cardStatementSettings } from '../../worker-core/src/card-statement.js';
import '../src/card-statement-browser.js';

function mount(prefix, options = {}) {
  const { document, Event } = parseHTML('<div><input id="name" aria-describedby="help"></div>');
  const parent = document.querySelector('div');
  const control = parent.querySelector('input');
  control.setCustomValidity = message => { control.message = message; };
  globalThis.DustWaveCardStatementField.mount(parent, control, cardStatementSettings(prefix, 'CLUB'), options);
  const output = parent.querySelector('output');
  assert.equal(control.getAttribute('aria-describedby'), 'help name-preview');
  assert.equal(output.getAttribute('aria-live'), 'polite');
  return {parent, output, control, fill(value) {
    control.value = value;
    control.dispatchEvent(new Event('input'));
  }};
}

test('fixed store name can be cleared, errors and counts update during input', () => {
  const {parent, output, control, fill} = mount('TEN LETTER');
  assert.equal(parent.querySelector('datalist'), null);
  assert.match(output.textContent, /Stripe account default/);
  fill('a store');
  assert.match(output.textContent, /TEN LETTER\* A STORE/);
  assert.match(output.textContent, /7 \/ 10/);
  fill('A'.repeat(11));
  assert.match(control.message, /Shorten/);
  fill('123');
  assert.match(control.message, /letter/);
  fill('');
  assert.equal(control.message, '');
  assert.equal(control.getAttribute('aria-invalid'), 'false');
});

test('title suggestions never overwrite manual input, unavailable prefix uses safe limit', () => {
  const {control, fill, output, parent} = mount('', {title: 'El Río'});
  assert.equal(control.placeholder, 'ELRIO-CLUB');
  assert.match(output.textContent, /unavailable/);
  fill('manual');
  control.dispatchEvent(new control.ownerDocument.defaultView.CustomEvent('statement-title', {detail: 'Oak'}));
  assert.equal(control.value, 'manual');
  assert.equal(parent.querySelector('option').value, 'OAK-CLUB');
  fill('');
  assert.match(output.textContent, /OAK-CLUB/);
});
