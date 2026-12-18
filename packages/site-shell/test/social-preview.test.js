import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { socialPreview } from '../src/social-preview.js';

test('public preview metadata escapes text and reuses the same description and artwork', () => {
  const title = 'Picture "A" & <script>alert(1)</script>';
  const card = { url: 'https://example.org/play?show=credits&poster=a', title, description: 'A & B', image: 'https://example.org/a.jpg' };
  const { document } = parseHTML('<html><head>' + socialPreview(card) + '</head></html>');
  assert.equal(document.querySelector('script'), null);
  for (const key of ['title', 'image', 'description']) {
    assert.equal(document.querySelector('[property="og:' + key + '"]').getAttribute('content'), card[key]);
    assert.equal(document.querySelector('[name="twitter:' + key + '"]').getAttribute('content'), card[key]);
  }
  assert.equal(document.querySelector('[property="og:url"]').getAttribute('content'), card.url);
  for (const value of ['javascript:alert(1)', 'https://guest:pass@example.org/']) {
    assert.throws(() => socialPreview({ ...card, image: value }));
    assert.throws(() => socialPreview({ ...card, url: value }));
  }
});
