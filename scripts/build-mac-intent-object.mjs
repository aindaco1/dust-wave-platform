import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { assertNewAppIntentTools } from '../packages/test-core/src/app-intents.js';

// Compile only a consumer's trusted Swift adapter. The host owns its ABI,
// application target, resources, entitlements, deployment floor and signing.
const [moduleName, minimum, source, header, ...toolIDs] = process.argv.slice(2);
if (process.platform !== 'darwin' || process.arch !== 'arm64' || !toolIDs.length
    || !/^[A-Za-z_]\w*$/.test(moduleName) || !/^\d+\.\d+$/.test(minimum)
    || !source.endsWith('.swift') || !header.endsWith('.h') || /[\r\n]/.test(source + header)) {
  console.error('Usage on Apple silicon: node scripts/build-mac-intent-object.mjs module minOS source.swift host.h ActionID [...]');
  process.exit(2);
}
const stage = mkdtempSync(join(tmpdir(), 'mac-intents-'));
const file = name => join(stage, name);
const run = (...args) => execFileSync('/usr/bin/xcrun', ['--sdk', 'macosx', ...args], {
  cwd: stage, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'],
}).trim();
try {
  const toolchain = resolve(run('--find', 'swiftc'), '../../..');
  const target = 'arm64-apple-macosx' + minimum;
  writeFileSync(file('protocols.json'), JSON.stringify(['AppIntent', 'AppEntity', 'AppEnum', 'AppShortcutsProvider']));
  run('swiftc', '-parse-as-library', '-swift-version', '6', '-target', target,
    '-module-name', moduleName, '-import-objc-header', resolve(header), '-DSIRI_PREVIEW',
    '-emit-object', '-emit-const-values', '-const-gather-protocols-list', file('protocols.json'),
    '-o', file('Intents.o'), resolve(source));
  writeFileSync(file('sources.txt'), resolve(source) + '\n');
  writeFileSync(file('constants.txt'), file('Intents.swiftconstvalues') + '\n');
  run('appintentsmetadataprocessor', '--output', stage, '--module-name', moduleName,
    '--toolchain-dir', toolchain, '--sdk-root', run('--show-sdk-path'),
    '--xcode-version', run('xcodebuild', '-version').split(/\s+/).at(-1),
    '--platform-family', 'macOS', '--deployment-target', minimum, '--target-triple', target,
    '--source-file-list', file('sources.txt'), '--swift-const-vals-list', file('constants.txt'));
  const preview = JSON.parse(readFileSync(file('Metadata.appintents/extract.actionsdata'), 'utf8'));
  assertNewAppIntentTools({ preview, toolIDs });
  writeFileSync(file('swift-library-path.txt'), join(toolchain, 'usr/lib/swift/macosx') + '\n');
  console.log(stage);
} catch (error) {
  rmSync(stage, { recursive: true, force: true });
  console.error(error.message);
  process.exitCode = 1;
}
