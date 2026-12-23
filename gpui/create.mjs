import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const source = resolve(import.meta.dirname, '..');
const shared = 'shared/dust-wave-platform';
const run = (cwd, program, ...args) => execFileSync(program, args, {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
}).trim();

function create(destination) {
  const root = resolve(destination);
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
  const module = join(platform, 'gpui');
  const { packages: [crate] } = JSON.parse(run(module, 'cargo', 'metadata', '--locked', '--no-deps', '--format-version', '1'));
  const gpui = crate.dependencies.find(dep => dep.name === 'gpui' && !dep.kind).req;
  const testCore = JSON.parse(readFileSync(join(platform, 'packages/test-core/package.json'), 'utf8'));
  const contract = { commit, packages: { 'test-core': testCore.version } };
  const write = (path, data) => writeFileSync(join(root, path), data, { flag: 'wx' });
  write('platform-desktop.json', JSON.stringify(contract, null, 2) + '\n');
  write('.gitignore', '/target/\n.DS_Store\n.env\n.env.*\n');
  write('Cargo.toml', `[package]
name = "${name}"
version = "0.1.0"
edition = "${crate.edition}"
publish = false

[dependencies]
dustwave-gpui = { path = "${shared}/gpui", version = "=${crate.version}" }
gpui = "${gpui}"

[dev-dependencies]
gpui = { version = "${gpui}", features = ["test-support"] }
`);
  mkdirSync(join(root, 'src'));
  const title = name.split('-').map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
  const starter = readFileSync(join(module, 'examples/starter.rs'), 'utf8');
  write('src/main.rs', starter.replace('"Studio"', JSON.stringify(title)));
  for (const file of ['rust-toolchain.toml', 'Cargo.lock']) {
    copyFileSync(join(module, file), join(root, file));
  }
  // Let Cargo reconcile the starter with the tested lock, preserving transitive versions.
  run(root, 'cargo', 'tree', '--depth', '0');
  git('add', '.gitmodules', shared);
  run(root, process.execPath, `${shared}/scripts/check-desktop-consumer.mjs`);
  console.log(`Created ${title} at ${root}\nRun cargo run --locked from the new directory.`);
}

try {
  if (process.argv.length !== 3) throw new Error('Usage: node gpui/create.mjs ../field-notes');
  create(process.argv[2]);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
