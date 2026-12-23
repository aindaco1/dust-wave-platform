import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('new game builds from a pinned checkout with one entry point for every platform', t => {
  const parent = mkdtempSync(join(tmpdir(), 'drift starter-'));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const cwd = join(parent, 'star-run');
  const create = () => execFileSync(process.execPath, [join(import.meta.dirname, 'create.mjs'), cwd], { stdio: 'pipe' });
  create();
  assert.throws(create, /already exists/);
  const read = path => readFileSync(join(cwd, path), 'utf8');
  const json = path => JSON.parse(read(path));
  const write = (path, data) => writeFileSync(join(cwd, path), JSON.stringify(data));
  const shared = 'shared/dust-wave-platform';
  const check = () => execFileSync(process.execPath, [`${shared}/scripts/check-desktop-consumer.mjs`], { cwd, stdio: 'pipe' });
  const config = json('drift.package.json');
  assert.equal(config.name, 'Star Run');
  assert.equal(config.id, 'dev.example.starrun');
  assert.equal(config.steam.appId, null);
  assert.deepEqual(config.android.permissions, []);
  assert.deepEqual(config.targets.toSorted(), [
    'android', 'ios', 'linux-x64', 'mac-arm64', 'mac-x64', 'native-linux-x64', 'win-x64',
  ]);
  assert.match(read(config.native.entry), /export function mount\(/);
  const lock = json('package-lock.json');
  assert.deepEqual(lock.packages['node_modules/@driftengine/core'],
    json(`${shared}/drift/package-lock.json`).packages['node_modules/@driftengine/core']);
  // A second node --test inherits this runner's context and silently skips its files.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const npm = (...args) => execFileSync('npm', args, {
    cwd, env, stdio: 'inherit', shell: process.platform === 'win32', timeout: 240_000,
  });
  npm('ci', '--no-fund', '--no-audit');
  npm('run', 'check');
  npm('run', 'doctor');
  assert.match(read(config.entry), /<title>Star Run<\/title>/);
  assert.match(read(config.entry), /src="\.\/assets\//);
  const steam = () => execFileSync(process.execPath, [`${shared}/drift/targets.mjs`, 'steam', 'mac-arm64', '42'], { cwd, stdio: 'pipe' });
  assert.throws(steam, /Set steam.appId/);
  mkdirSync(join(cwd, 'out/mac-arm64/mac-arm64'), { recursive: true });
  write('drift.package.json', { ...config, steam: { appId: 41 } });
  steam();
  assert.match(read('out/mac-arm64/app_build_41.vdf'), /"setlive"\s+""/);
  assert.match(read('out/mac-arm64/depot_build_42.vdf'), /"contentroot"\s+"\.\/mac-arm64"/);
  lock.packages['node_modules/@driftengine/core'].version = '0.0.0';
  write('package-lock.json', lock);
  assert.throws(check, /@driftengine\/core/);
});
