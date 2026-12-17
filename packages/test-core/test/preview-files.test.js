import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { assertPreviewFiles } from '../src/preview-files.js';

test('static preview requires exactly the requested files and rejects symlinks', t => {
  const root = mkdtempSync(join(tmpdir(), 'preview-'));
  t.after(() => rmSync(root, { recursive:true, force:true }));
  mkdirSync(join(root, 'en'));
  const name = 'en/index.html';
  writeFileSync(join(root, name), 'ok');
  assertPreviewFiles(root, [name]);
  assert.throws(() => assertPreviewFiles(root, [name, 'other']), /Missing/);
  assert.throws(() => assertPreviewFiles(root, []), /Unexpected/);
  symlinkSync(join(root,name), join(root,'extra'));
  assert.throws(() => assertPreviewFiles(root, [name,'extra']), /Unexpected/);
});
