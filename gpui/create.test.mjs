import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

// Reuse the module build cache across temporary apps.
const env = { ...process.env, CARGO_TARGET_DIR: process.env.CARGO_TARGET_DIR || join(import.meta.dirname, 'target') };
const run = (cwd, program, ...args) => execFileSync(program, args, { cwd, env, encoding: 'utf8', stdio: 'pipe' });
const create = (cwd, name) => run(cwd, process.execPath, join(import.meta.dirname, 'create.mjs'), name);

test('create a standalone locked consumer from the committed Platform checkout', t => {
  const parent = mkdtempSync(join(tmpdir(), 'gpui starter-'));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  assert.throws(() => create(parent, 'bad name'), /lowercase/);
  assert.deepEqual(readdirSync(parent), []);
  const app = join(parent, 'field-notes');
  create(parent, 'field-notes');
  const pin = run(import.meta.dirname, 'git', 'rev-parse', 'HEAD').trim();
  const contract = JSON.parse(readFileSync(join(app, 'platform-desktop.json'), 'utf8'));
  assert.equal(contract.commit, pin);
  const main = join(app, 'src/main.rs');
  assert.match(readFileSync(main, 'utf8'), /"Field Notes"/);
  const check = () => run(app, process.execPath, 'shared/dust-wave-platform/scripts/check-desktop-consumer.mjs');
  check();
  run(app, 'cargo', 'test', '--locked');
  run(app, 'cargo', 'build', '--locked');
  writeFileSync(join(app, 'platform-desktop.json'), JSON.stringify({ ...contract, commit: '0'.repeat(40) }));
  assert.throws(check, /differs from expected pin/);
  writeFileSync(main, 'consumer changes');
  assert.throws(() => create(parent, 'field-notes'), /already exists/);
  assert.equal(readFileSync(main, 'utf8'), 'consumer changes');
});
