import assert from 'node:assert/strict';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { auditPageMetadata } from '../src/page-metadata.js';

function check(title, heading) {
  const { document } = parseHTML('<html><head><title></title></head><body><h1></h1></body></html>');
  document.querySelector('title').textContent = title;
  document.querySelector('h1').textContent = heading;
  return auditPageMetadata(document, '/');
}

test('flags entity spelling left in a rendered heading-based title', () => {
  const error = '/: page heading appears double-escaped in title';
  assert.ok(check('Terms &amp; details · Shop', 'Terms & details').includes(error));
  assert.ok(check('You&#39;re Only Young Once ends Dec 13 · The Pool', "You're Only Young Once").includes(error));
  assert.ok(!check('Terms & details · Shop', 'Terms & details').includes(error));
  assert.ok(!check('How to use &amp;', 'How to use &amp;').includes(error));
});

test('preserves the missing title and social metadata diagnostics', () => {
  assert.deepEqual(check('', 'Heading'), ['title', 'og:title', 'og:url', 'og:image', 'twitter:card', 'twitter:title'].map(label => `/: missing ${label}`));
});
