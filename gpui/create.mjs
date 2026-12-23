import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createDesktopApp } from '../scripts/create-desktop-app.mjs';

createDesktopApp('gpui', 'cargo run --locked', ({ root, name, title, shared, module, run, write }) => {
  const { packages: [crate] } = JSON.parse(run(module, 'cargo', 'metadata', '--locked', '--no-deps', '--format-version', '1'));
  const gpui = crate.dependencies.find(dep => dep.name === 'gpui' && !dep.kind).req;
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
  const starter = readFileSync(join(module, 'examples/starter.rs'), 'utf8');
  write('src/main.rs', starter.replace('"Studio"', JSON.stringify(title)));
  for (const file of ['rust-toolchain.toml', 'Cargo.lock']) {
    copyFileSync(join(module, file), join(root, file));
  }
  // Let Cargo reconcile the starter with the tested lock, preserving transitive versions.
  run(root, 'cargo', 'tree', '--depth', '0');
});
