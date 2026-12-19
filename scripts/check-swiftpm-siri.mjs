import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { assertNewAppIntentTools } from '../packages/test-core/src/app-intents.js';

// Development probe for first-time adopters. The package and product must have
// the same name. Only read the compiler output from this isolated invocation.
const [source, product, moduleName, minimum, ...toolIDs] = process.argv.slice(2);
if (process.platform !== 'darwin' || process.arch !== 'arm64' || !toolIDs.length
    || ![product, moduleName].every(s => /^[A-Za-z_]\w*$/.test(s)) || !/^\d+\.\d+$/.test(minimum)) {
  console.error('Usage on Apple silicon: node scripts/check-swiftpm-siri.mjs package-dir product module minOS ActionID [...]');
  process.exit(2);
}
const stage = mkdtempSync(join(tmpdir(), 'swiftpm-siri-'));
const root = resolve(source);
const scratch = join(stage, 'build');
const xcrun = (...args) => execFileSync('/usr/bin/xcrun', args, { encoding: 'utf8' }).trim();
console.log(`Temporary preview workspace: ${stage}`);
execFileSync('/usr/bin/xcrun', ['swift', 'build', '--build-system', 'swiftbuild', '--arch', 'arm64',
  '--package-path', root, '--scratch-path', scratch, '--disable-automatic-resolution', '--product', product,
  '-Xswiftc', '-DSIRI_PREVIEW'], { stdio: 'inherit' });

const objects = join(scratch, 'out/Intermediates.noindex', product + '.build/Debug',
  product + '-p.build/Objects-normal/arm64');
function fileList(dir, extension, filename) {
  const paths = readdirSync(dir, { recursive: true }).filter(name => name.endsWith(extension))
    .sort().map(name => join(dir, name));
  if (!paths.length || paths.some(path => /[\r\n]/.test(path))) throw Error('Invalid compiler file list');
  const file = join(stage, filename);
  writeFileSync(file, paths.join('\n') + '\n');
  return file;
}
const binary = join(scratch, 'out/Products/Debug', product);
const minOS = xcrun('vtool', '-show-build', binary).match(/\bminos\s+(\S+)/)?.[1];
if (minOS !== minimum) throw Error(`Deployment target mismatch. Expected ${minimum}, found ${minOS}`);
const toolchain = resolve(xcrun('--find', 'swiftc'), '../../..');
xcrun('appintentsmetadataprocessor', '--output', stage, '--module-name', moduleName,
  '--toolchain-dir', toolchain, '--sdk-root', xcrun('--sdk', 'macosx', '--show-sdk-path'),
  '--xcode-version', xcrun('xcodebuild', '-version').split(/\s+/).at(-1),
  '--platform-family', 'macOS', '--deployment-target', minimum, '--target-triple', 'arm64-apple-macosx' + minimum,
  '--source-file-list', fileList(join(root, 'Sources', moduleName), '.swift', 'sources.txt'),
  '--swift-const-vals-list', fileList(objects, '.swiftconstvalues', 'constants.txt'));
const preview = JSON.parse(readFileSync(join(stage, 'Metadata.appintents/extract.actionsdata'), 'utf8'));
assertNewAppIntentTools({ preview, toolIDs });
console.log(`Verified ${toolIDs.length} preview tool(s) on macOS 27.3 and a macOS ${minimum} binary minimum.`);
