import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./build-mac-intent-object.mjs', import.meta.url));
test('foreign host compilation requires an explicit module, minimum and action list', () => {
  const run = spawnSync(process.execPath, [script, 'Bad/Module', '13', 'a.swift', 'b.h'], { encoding: 'utf8' });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /Usage/);
});

test('a native host can link one gated action with an exact C acknowledgement', t => {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') return t.skip('Apple silicon only');
  const sdk = spawnSync('xcrun', ['--sdk', 'macosx', '--show-sdk-version'], { encoding: 'utf8' });
  const [major, minor] = (sdk.stdout || '').split('.').map(Number);
  if (sdk.status || !(major > 27 || (major === 27 && minor >= 3))) return t.skip('Needs macOS 27.3 SDK');
  const root = mkdtempSync(join(tmpdir(), 'native fixture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const source = join(root, 'Fixture.swift');
  const header = join(root, 'Fixture.h');
  writeFileSync(header, 'int fixture_accept(void);\n');
  writeFileSync(source, `#if SIRI_PREVIEW
import AppIntents
@available(macOS 27.3, *)
@AppIntent(.tool)
struct SampleIntent: AppIntent {
    static let title: LocalizedStringResource = "Show Sample"
    static let description = IntentDescription("Show a test window.")
    @MainActor func perform() async throws -> some IntentResult & ReturnsValue<Int> {
        .result(value: Int(fixture_accept()))
    }
}
#endif
`);
  const args = [script, 'ExampleTools', '13.0', source, header];
  const env = { ...process.env, TMPDIR: root };
  const stage = execFileSync(process.execPath, [...args, 'SampleIntent'], { encoding: 'utf8', env }).trim();
  const metadata = JSON.parse(readFileSync(join(stage, 'Metadata.appintents/extract.actionsdata')));
  assert.deepEqual(Object.keys(metadata.actions), ['SampleIntent']);
  const host = join(root, 'Host.c');
  writeFileSync(host, 'int fixture_accept(void) { return 1; }\nint main(void) { return 0; }\n');
  const app = join(root, 'Sample.app');
  const contents = join(app, 'Contents');
  mkdirSync(join(contents, 'MacOS'), { recursive: true });
  writeFileSync(join(contents, 'Info.plist'),
    '<plist version="1.0"><dict><key>CFBundleExecutable</key><string>host</string>' +
    '<key>LSMinimumSystemVersion</key><string>13.0</string></dict></plist>');
  cpSync(join(stage, 'Metadata.appintents'), join(contents, 'Resources/Metadata.appintents'), { recursive: true });
  const binary = join(contents, 'MacOS/host');
  execFileSync('xcrun', ['clang', '-mmacosx-version-min=13.0', host, join(stage, 'Intents.o'),
    '-L' + readFileSync(join(stage, 'swift-library-path.txt'), 'utf8').trim(), '-L/usr/lib/swift', '-o', binary]);
  const imports = execFileSync('nm', ['-u', '-m', binary], { encoding: 'utf8' });
  assert.match(imports, /weak external .*ToolIntent/);
  assert.doesNotMatch(imports, /fixture_accept/);
  execFileSync(binary);
  const check = fileURLToPath(new URL('./check-siri-preview.mjs', import.meta.url));
  const bundle = [check, '--new', app];
  execFileSync(process.execPath, [...bundle, '13.0', 'SampleIntent']);
  assert.equal(spawnSync(process.execPath, [...bundle, '14.0', 'SampleIntent']).status, 1);
  const before = readFileSync(join(contents, 'Info.plist'), 'utf8');
  writeFileSync(join(contents, 'Info.plist'), before.replace('13.0', '27.3'));
  const raised = spawnSync(process.execPath, [...bundle, '13.0', 'SampleIntent'], { encoding: 'utf8' });
  assert.equal(raised.status, 1);
  assert.match(raised.stderr, /Unexpected bundle minimum/);
  assert.equal(spawnSync(process.execPath, [...args, 'UnapprovedIntent'], { env }).status, 1);
});
