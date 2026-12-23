import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function desktopVersion(module) {
  const manifest = readFileSync(join(module, 'desktop/package.blood'), 'utf8');
  const version = manifest.match(/^\s*version:\s*"(\d+\.\d+\.\d+)"\s*$/m);
  assert.ok(version, 'Expected an exact Blood desktop version');
  return version[1];
}
