import test from 'node:test';
import assert from 'node:assert/strict';
import { openFrontmatter, proseRegions } from '../src/editor-source.js';

test('prose on either side of mixed markup stays editable while embeds and scripts stay opaque', () => {
  const text = 'First **line**.\r\n\r\n<script>\n\nprivate()\n\n</script>\r\n\r\n<!-- keep -->\n<iframe src="https://example.test"></iframe>\n\nLast.';
  assert.deepEqual(proseRegions(text).map(r => r.text), ['First **line**.', 'Last.']);
  assert.deepEqual(proseRegions('<script>\n\nunfinished'), []);
});
test('unrecognized envelopes are never rewritten', () => {
  for (const source of ['---\na: b', 'intro\n---\nname: X\n---\n']) assert.throws(() => openFrontmatter(source, {}));
});
