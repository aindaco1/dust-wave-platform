import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createDesktopApp } from '../scripts/create-desktop-app.mjs';

createDesktopApp('drift', 'npm ci && npm run dev', ({ root, name, title, shared, module, write }) => {
  const read = file => readFileSync(join(module, file), 'utf8');
  const json = (file, data) => write(file, JSON.stringify(data, null, 2) + '\n');
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const config = JSON.parse(read('drift.package.json'));
  const driftVersion = pkg.version;
  const platform = `${shared}/drift`;

  for (const file of ['.gitignore', '.npmrc', 'tsconfig.json', 'vite.config.ts']) write(file, read(file));
  for (const dir of ['src', 'test']) {
    mkdirSync(join(root, dir));
    for (const file of readdirSync(join(module, dir))) {
      write(`${dir}/${file}`, read(`${dir}/${file}`).replace("'../runtime.ts'", `'../${platform}/runtime.ts'`));
    }
  }
  write('index.html', read('index.html').replace(`<title>${config.name}</title>`, `<title>${title}</title>`));
  json('drift.package.json', { ...config, name: title, id: `dev.example.${name.replaceAll('-', '')}` });
  pkg.name = lock.name = lock.packages[''].name = name;
  pkg.version = lock.version = lock.packages[''].version = '0.1.0';
  for (const key of ['package', 'steam']) {
    pkg.scripts[key] = pkg.scripts[key].replace('targets.mjs', `${platform}/targets.mjs`);
  }
  pkg.scripts.check = `node ${shared}/scripts/check-desktop-consumer.mjs && npm test && npm run build`;
  json('package.json', pkg);
  json('package-lock.json', lock);
  return { driftVersion };
});
