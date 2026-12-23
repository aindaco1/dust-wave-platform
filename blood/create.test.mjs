import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('a generated Blood app uses the pinned desktop package and the tested UI lock', t => {
  const parent = mkdtempSync(join(tmpdir(), 'blood starter-'));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const cwd = join(parent, 'field-notes');
  const setup = execFileSync(process.execPath, [join(import.meta.dirname, 'create.mjs'), cwd], { encoding: 'utf8' });
  assert.match(setup, /blood pkg fetch && blood run/);
  const shared = 'shared/dust-wave-platform';
  const read = file => readFileSync(join(cwd, file), 'utf8');
  const check = () => execFileSync(process.execPath, [`${shared}/scripts/check-desktop-consumer.mjs`], { cwd, stdio: 'pipe' });
  check();
  assert.match(read('app/main.blood'), /"Field Notes"/);
  const lock = read(`${shared}/blood/package.lock`);
  assert.equal(read('package.lock'), lock);
  const env = { ...process.env };
  if (process.platform === 'linux') env.BLOOD_CC = join(cwd, shared, 'blood/linux-cc');
  const blood = (...args) => execFileSync('blood', args, { cwd, env, stdio: 'inherit', timeout: 180_000 });
  blood('pkg', 'fetch');
  assert.equal(read('package.lock'), lock);
  blood('check');
  blood('test', '--frozen');
  blood('build', '--frozen', '-o', '.blood/field-notes');
  // Hosted macOS runners may lack a Metal device. Run the native CI check under Xvfb.
  if (process.platform === 'linux') {
    const smoke = env => execFileSync('.blood/field-notes', ['--smoke-test'], { cwd, env, timeout: 30_000, stdio: 'pipe' });
    smoke(env);
    const headless = { ...env };
    delete headless.DISPLAY;
    delete headless.WAYLAND_DISPLAY;
    assert.throws(() => smoke(headless), { status: 2 });
  }
  assert.equal(read('package.lock'), lock);
  const pin = JSON.parse(read('platform-desktop.json'));
  writeFileSync(join(cwd, 'platform-desktop.json'), JSON.stringify({ ...pin, bloodVersion: '999.0.0' }));
  assert.throws(check, /Blood desktop version/);
});
