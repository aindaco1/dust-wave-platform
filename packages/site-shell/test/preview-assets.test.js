import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePreview, previewSource, previewHead } from '../src/preview-assets.js';

test('normalizes the selected preview, leaving titles, alt text and canonical links intact', () => {
  const alt = '<meta property="og:image:alt" content="Desert &amp; sea">';
  const head = '<link rel="canonical" href="https://example.com/">' + alt +
    '<meta property=og:image content=https://example.com/old.gif><meta content="old" name="twitter:image">';
  const image = 'https://example.com/card.jpg';
  assert.equal(previewSource(head), 'https://example.com/old.gif');
  const result = previewHead(head, image);
  assert.ok(result.includes(alt));
  assert.equal(result.split(image).length, 4);
  assert.equal(previewSource(result), image);
  assert.equal(result, previewHead(result, image));
});

test('rejects unexpected dimensions, file types and oversize previews', async () => {
  const sharp = fields => () => ({ metadata: () => ({ width: 1200, height: 630, format: 'jpeg', ...fields }) });
  assert.equal(await validatePreview(sharp(), { length: 1234 }), 'image/jpeg');
  for (const props of [{ height: 620 }, { width: 300 }, { format: 'svg' }]) {
    await assert.rejects(validatePreview(sharp(props), { length: 1234 }));
  }
  await assert.rejects(validatePreview(sharp(), { length: 5000000 }));
});
