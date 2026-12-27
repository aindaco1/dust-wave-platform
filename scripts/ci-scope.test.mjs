import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { changedPaths, selectChecks } from './ci-scope.mjs';

test('route changes to the checks that consume them', () => {
  const cases = [
    [['docs/guide.md', 'blood/src/main.blood', 'gpui/Cargo.lock', 'drift/package.json'], []],
    [['packages/admin-shell/src/forms.js', 'package.json', 'package-lock.json', 'README.md'], ['node']],
    [['packages/inventory-core/src/expiry.js'], ['inventory', 'node']],
    [['packages/site-shell/src/ui.js'], ['jekyll', 'node']],
    [['examples/recipes/jekyll-site/Gemfile'], ['jekyll']],
    [['scripts/test-recipes.mjs'], ['jekyll', 'node']],
    [['native/Package.swift', 'qt/CMakeLists.txt'], ['native', 'qt']],
    [['scripts/test-native-version.sh'], ['native']],
    [['desktop/Sources/Updater.swift', 'scripts/test-desktop-version.sh'], ['desktop']],
    [['support/Sources/Report.swift'], ['desktop', 'support']],
    [['tools/macos-display/test_support.py'], ['display']],
    [['tools/common-voice/main.py'], ['node']],
    [['.github/workflows/drift.yml'], []],
    [[], []]
  ];
  for (const [paths, expected] of cases) {
    assert.deepEqual([...selectChecks(paths)].sort(), expected, paths.join(', '));
  }
});

test('missing history, unknown paths and CI changes run the complete matrix', () => {
  const all = ['desktop', 'display', 'inventory', 'jekyll', 'native', 'node', 'qt', 'support'];
  for (const paths of [null, ['.github/workflows/ci.yml'], ['scripts/ci-scope.mjs'], ['new-stack/config']]) {
    assert.deepEqual([...selectChecks(paths)].sort(), all);
  }
  assert.equal(changedPaths('push', '0'.repeat(40), '1'.repeat(40)), null);
  assert.equal(changedPaths('pull_request', '1'.repeat(40), '2'.repeat(40)), null);
});

test('PRs compare against the merge base, pushes include every commit and both sides of renames', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'ci-scope-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  const commit = () => {
    git('add', '-A');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', 'commit', '-qm', 'fixture');
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q');
  writeFileSync(join(cwd, 'before'), 'test');
  const start = commit();
  writeFileSync(join(cwd, 'base-only'), '');
  const base = commit();
  git('checkout', '-q', '--detach', start);
  git('mv', 'before', 'after\nname');
  commit();
  writeFileSync(join(cwd, 'new'), '');
  const head = commit();
  const expected = ['after\nname', 'before', 'new'];
  assert.deepEqual(changedPaths('pull_request', base, head, cwd), expected);
  assert.deepEqual(changedPaths('push', start, head, cwd), expected);
  assert.equal(changedPaths('push', base, head, cwd), null);
});
