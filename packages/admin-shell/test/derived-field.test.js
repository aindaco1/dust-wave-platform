import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { bindDerivedField } from '../src/derived-field.js';

function fields() {
  const { document, Event } = parseHTML('<input><output></output>');
  const input = document.querySelector('input');
  const output = document.querySelector('output');
  function type(value) {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    return output.textContent;
  }
  return { input, output, type };
}

test('new identifiers follow the input using the consumer policy, even on clear and paste', () => {
  const { input, output, type } = fields();
  input.value = 'One';
  const unbind = bindDerivedField(input, output, { derive: value => value && value.toLowerCase() + '.md' });
  assert.equal(output.textContent, 'one.md');
  assert.equal(type('Two'), 'two.md');
  assert.equal(type(''), '');
  assert.equal(type('<img>'), '<img>.md');
  assert.equal(output.children.length, 0);
  unbind();
  assert.equal(type('Three'), '<img>.md');
});
test('persisted identifiers are independent of future edits', () => {
  const { input, output, type } = fields();
  const unbind = bindDerivedField(input, output, { original: 'existing', derive: () => assert.fail() });
  assert.equal(output.textContent, 'existing');
  assert.equal(type('Renamed'), 'existing');
  unbind();
});
