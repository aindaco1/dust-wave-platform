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

test('optional social profile checks image declarations, parity and sample price leakage', () => {
  const { document } = parseHTML('<html><head><title>Film</title><meta property="og:url" content="https://example.org/"></head></html>');
  const add = (key, value) => {
    const tag = document.createElement('meta');
    tag.setAttribute(key.startsWith('twitter:') ? 'name' : 'property', key);
    tag.setAttribute('content', value);
    document.head.append(tag);
    return tag;
  };
  for (const key of ['title','description','image','image:alt']) {
    for (const prefix of ['og:', 'twitter:']) add(prefix + key, key);
  }
  add('twitter:card', 'summary_large_image');
  add('og:image:type', 'image/jpeg');
  const width = add('og:image:width', '1200');
  add('og:image:height', '630');
  const profile = { image: {width:1200,height:630,type:'image/jpeg'}, omitOffers:true };
  assert.deepEqual(auditPageMetadata(document, '/', profile), []);
  document.querySelector('[name="twitter:image:alt"]').remove();
  width.setAttribute('content', '630');
  add('product:price:amount', '100');
  document.body.innerHTML = '<script type="application/ld+json">{"@graph":[{"offers":[{}]}]}</script>';
  assert.equal(auditPageMetadata(document, '/', profile).length, 4);
  assert.deepEqual(auditPageMetadata(document, '/'), []);
});
