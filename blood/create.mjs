import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDesktopApp } from '../scripts/create-desktop-app.mjs';
import { desktopVersion } from './version.mjs';

const command = 'blood pkg fetch --frozen && blood run';
createDesktopApp('blood', command, ({ root, name, title, shared, module, write }) => {
  const read = path => readFileSync(join(module, path), 'utf8');
  const desktop = `${shared}/blood/desktop`;
  mkdirSync(join(root, 'app'));
  for (const file of ['.gitattributes', '.gitignore', 'package.lock', 'app/package.blood', 'app/main_tests.blood']) {
    write(file, read(file));
  }
  write('app/main.blood', read('app/main.blood').replace('"Studio"', JSON.stringify(title)));
  write('package.blood', read('package.blood').replace('"example"', JSON.stringify(name.replaceAll('-', '_'))));
  write('workspace.blood', read('workspace.blood').replace('"desktop"', JSON.stringify(desktop)));
  if (process.platform === 'linux') console.log(`On Linux first export BLOOD_CC="$PWD/${shared}/blood/linux-cc" in the new directory.`);
  return { bloodVersion: desktopVersion(module) };
});
