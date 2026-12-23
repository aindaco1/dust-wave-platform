#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertConsumerPin } from '../packages/test-core/src/consumer-pin.js';

// Git expands Windows 8.3 directory aliases, including the runner's temporary directory.
const root = realpathSync.native(process.argv[2] || '.');
const contract = JSON.parse(readFileSync(resolve(root, process.argv[3] || 'platform-desktop.json'), 'utf8'));
assertConsumerPin({ root, expectedCommit: contract.commit, packages: contract.packages });
if (contract.bloodVersion !== undefined) {
  const { desktopVersion } = await import('../blood/version.mjs');
  assert.equal(desktopVersion(resolve(root, 'shared/dust-wave-platform/blood')), contract.bloodVersion, 'Blood desktop version');
}
if (contract.driftVersion !== undefined) {
  const json = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
  const drift = json('shared/dust-wave-platform/drift/package.json');
  assert.equal(drift.version, contract.driftVersion, 'Drift module version');
  const app = json('package.json');
  const lock = json('package-lock.json');
  for (const group of ['dependencies', 'devDependencies']) {
    for (const [name, version] of Object.entries(drift[group])) {
      if (!name.startsWith('@driftengine/')) continue;
      assert.equal(app[group]?.[name], version, `${name} declaration`);
      assert.equal(lock.packages[`node_modules/${name}`]?.version, version, `${name} locked version`);
    }
  }
}
if (contract.desktopVersion) {
  assert.equal(readFileSync(resolve(root, 'shared/dust-wave-platform/desktop/VERSION'), 'utf8').trim(), contract.desktopVersion);
}
for (const [field, directory] of [['supportVersion', 'support'], ['qtVersion', 'qt']]) {
  if (contract[field]) assert.equal(readFileSync(resolve(root, `shared/dust-wave-platform/${directory}/VERSION`), 'utf8').trim(), contract[field]);
}
if (contract.sparkle) {
  const { packagePath, version, revision } = contract.sparkle;
  const manifest = readFileSync(resolve(root, packagePath, 'Package.swift'), 'utf8');
  assert.ok(manifest.includes(`exact: "${version}"`), 'Retain the exact consumer Sparkle declaration');
  const lock = JSON.parse(readFileSync(resolve(root, packagePath, 'Package.resolved'), 'utf8'));
  const pin = lock.pins.find(entry => entry.identity === 'sparkle');
  assert.equal(pin?.state.version, version, 'Sparkle version changed');
  assert.equal(pin?.state.revision, revision, 'Sparkle revision changed');
}
console.log('Platform gitlink, package versions and retained dependency pins verified.');
