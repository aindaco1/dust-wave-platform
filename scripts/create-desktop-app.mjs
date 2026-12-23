import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const source = resolve(import.meta.dirname, '..');
const shared = 'shared/dust-wave-platform';
const run = (cwd, program, ...args) => execFileSync(program, args, {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
}).trim();

function create(kind, command, scaffold) {
  if (process.argv.length !== 3) throw new Error(`Usage: node ${kind}/create.mjs ../field-notes`);
  const root = resolve(process.argv[2]);
  const name = basename(root);
  const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9]|target|deps|build|examples|incremental)$/;
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name) || reserved.test(name)) {
    throw new Error('Use a lowercase app name with letters, digits and single hyphens, such as field-notes.');
  }

  // Like Platform recipes, clone the committed candidate, never a moving remote branch.
  const commit = run(source, 'git', 'rev-parse', 'HEAD');
  mkdirSync(root);
  const git = (...args) => run(root, 'git', ...args);
  git('init', '--quiet');
  git('-c', 'protocol.file.allow=always', 'submodule', 'add', '--quiet', source.replaceAll('\\', '/'), shared);
  git('-C', shared, 'checkout', '--quiet', '--detach', commit);
  git('submodule', 'set-url', shared, 'https://github.com/aindaco1/dust-wave-platform.git');

  const platform = join(root, shared);
  const module = join(platform, kind);
  const title = name.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
  const write = (path, data) => writeFileSync(join(root, path), data, { flag: 'wx' });
  const pins = scaffold({ root, name, title, shared, module, run, write });
  const testCore = JSON.parse(readFileSync(join(platform, 'packages/test-core/package.json'), 'utf8'));
  const contract = { commit, packages: { 'test-core': testCore.version }, ...pins };
  write('platform-desktop.json', JSON.stringify(contract, null, 2) + '\n');
  git('add', '.gitmodules', shared);
  run(root, process.execPath, `${shared}/scripts/check-desktop-consumer.mjs`);
  console.log(`Created ${title} at ${root}\nRun ${command} from the new directory.`);
}

export function createDesktopApp(kind, command, scaffold) {
  try {
    create(kind, command, scaffold);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
