import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { depotScripts } from '@driftengine/package/dist/steam/depot.js';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const manifest = read('drift.package.json');
const [operation, target, depot] = process.argv.slice(2);
assert(manifest.targets.includes(target), `Choose a target from ${manifest.targets.join(', ')}`);

// The two native add-ons still pipe into tar 7's removed streaming API.
// Use their exact release assets only on Linux x64, checking bytes before extraction.
async function installBinding(name, version, asset, sha256) {
  const dir = join('node_modules', '@kmamal', name);
  assert.equal(read(join(dir, 'package.json')).version, version, 'Review the native binary pin');
  const repo = name === 'sdl' ? 'node-sdl' : name;
  const url = `https://github.com/kmamal/${repo}/releases/download/v${version}/${asset}-v${version}-linux-x64.tar.gz`;
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  const input = Buffer.from(await response.arrayBuffer());
  assert.equal(createHash('sha256').update(input).digest('hex'), sha256, `Unexpected ${asset} archive`);
  const dest = join(dir, 'dist');
  mkdirSync(dest, { recursive: true });
  execFileSync('tar', ['-xzf', '-', '-C', dest], { input });
}

if (operation === 'build') {
  if (target === 'native-linux-x64') {
    assert(process.platform === 'linux' && process.arch === 'x64', 'Build native-linux-x64 on Linux x64');
    // The packager copies process.execPath. Dawn 0.2.0 aborts on Node 24 before mounting the game.
    assert(process.versions.node.startsWith('22.'), 'Use Node 22.23.4+ on the 22.x line for native-linux-x64');
    await installBinding('gpu', '0.2.0', 'dawn', '5790b686d71c87dc3dd25afc45b74690c1b302f1487b3c9c7a9f6c86a40a9593');
    await installBinding('sdl', '0.11.13', 'sdl.node', 'ececc8cd92cd5fbea6275cd919b11173df951a92bc8e9eb184cf70a59bf2a2a5');
  }
  const cli = fileURLToPath(import.meta.resolve('@driftengine/package/bin/drift-package.mjs'));
  execFileSync(process.execPath, [cli, 'build', `--target=${target}`], { stdio: 'inherit' });
} else if (operation === 'steam') {
  // The packager assumes "mac" for both architectures, but electron-builder uses mac-arm64 on Apple Silicon.
  const folder = {
    'linux-x64': 'linux-unpacked', 'win-x64': 'win-unpacked', 'mac-arm64': 'mac-arm64',
    'mac-x64': 'mac', 'native-linux-x64': manifest.id.split('.').at(-1),
  }[target];
  assert(folder, 'Steam needs a desktop target');
  const appId = manifest.steam.appId;
  assert(Number.isSafeInteger(appId) && appId > 0, 'Set steam.appId in drift.package.json first');
  assert(/^[1-9]\d*$/.test(depot) && Number.isSafeInteger(Number(depot)), 'Supply the Steam depot ID');
  const dir = join('out', target);
  assert(statSync(join(dir, folder)).isDirectory(), 'Build this desktop target first');
  const files = depotScripts({ appId, depotId: Number(depot), description: target, contentRoot: folder, branch: null });
  writeFileSync(join(dir, files.appFileName), files.app);
  writeFileSync(join(dir, files.depotFileName), files.depot);
  console.log(`Steam depot files written to ${dir}`);
} else {
  throw new Error('Expected build or steam');
}
