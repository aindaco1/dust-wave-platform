import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join, resolve } from 'node:path';
import { assertAppIntentPreview, assertNewAppIntentTools } from '../packages/test-core/src/app-intents.js';

const [standard, preview, ...args] = process.argv.slice(2);
if (!args.length || (standard === '--new' && (args.length < 2 || !/^\d+\.\d+$/.test(args[0])))) {
  console.error('Usage: node scripts/check-siri-preview.mjs standard.app preview.app ActionID ... [--add NewActionID ...]');
  console.error('   or: node scripts/check-siri-preview.mjs --new preview.app minOS ActionID [ActionID ...]');
  process.exit(2);
}
function extract(bundle) {
  return JSON.parse(readFileSync(join(bundle, 'Contents/Resources/Metadata.appintents/extract.actionsdata'), 'utf8'));
}
if (standard === '--new') {
  const [minimum, ...toolIDs] = args;
  assertNewAppIntentTools({ preview: extract(preview), toolIDs });
  const run = (...argv) => execFileSync('/usr/bin/xcrun', argv,
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).trim();
  const contents = resolve(preview, 'Contents');
  const info = key => run('plutil', '-extract', key, 'raw', '-o', '-', join(contents, 'Info.plist'));
  const executable = info('CFBundleExecutable');
  if (!executable || executable !== basename(executable) || /^\.{1,2}$/.test(executable)) {
    throw Error('Invalid bundle executable');
  }
  const binary = join(contents, 'MacOS', executable);
  // Legacy plists may specify a lower Intel floor than the arm64 slice.
  const declared = info('LSMinimumSystemVersion');
  const [major, minor = 0, patch = 0] = declared.split('.').map(Number);
  const [targetMajor, targetMinor] = minimum.split('.').map(Number);
  if (!/^\d+(\.\d+){0,2}$/.test(declared) || major > targetMajor
      || (major === targetMajor && (minor > targetMinor || (minor === targetMinor && patch > 0)))) {
    throw Error('Unexpected bundle minimum');
  }
  if (run('lipo', '-archs', binary) !== 'arm64'
      || run('vtool', '-show-build', binary).match(/\bminos\s+(\S+)/)?.[1] !== minimum) {
    throw Error('Unexpected preview architecture or deployment target');
  }
  const imports = run('nm', '-u', '-m', binary).split('\n').filter(line => line.includes('ToolIntent'));
  if (!imports.some(line => line.includes('ToolIntentMp')) || imports.some(line => !line.includes('weak external'))) {
    throw Error('Missing or strongly linked ToolIntent reference');
  }
  if (targetMajor < 13) {
    const commands = run('otool', '-l', binary).split(/Load command \d+/);
    const framework = commands.filter(command => command.includes('/AppIntents.framework/'));
    if (framework.length !== 1 || !framework[0].includes('cmd LC_LOAD_WEAK_DYLIB')) {
      throw Error('AppIntents must be weak linked before macOS 13');
    }
  }
  console.log(`Verified ${toolIDs.length} packaged tool(s), weak linkage and macOS ${minimum} minimum.`);
} else {
  const split = args.indexOf('--add');
  if (split === args.length - 1) throw Error('Missing additional tool list');
  const toolIDs = split < 0 ? args : args.slice(0, split);
  const additionalToolIDs = split < 0 ? [] : args.slice(split + 1);
  assertAppIntentPreview({ standard: extract(standard), preview: extract(preview), toolIDs, additionalToolIDs });
  console.log(`Verified ${toolIDs.length} promoted tools, ${additionalToolIDs.length} new tools and unchanged shortcuts.`);
}
