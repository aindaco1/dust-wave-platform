import assert from 'node:assert/strict';
import test from 'node:test';
import { usedChanges, inspect } from './audit-consumers.mjs';

test('filters changed files by exact alias, direct path and native package', () => {
  const files = ['packages/test-core/src/jev.js', 'packages/admin-shell/src/editor.js',
    'support/Sources/Report.swift', 'packages/test-core/src/preview-files.js'];
  const source = '@dustwave/test-core/jev shared/dust-wave-platform/packages/admin-shell/src/editor.js shared/dust-wave-platform/support';
  assert.deepEqual(usedChanges(source, files), files.slice(0, 3));
  assert.deepEqual(usedChanges('@dustwave/test-core/jev-new', files), []);
});

test('missing checkout stays incomplete even when its pin is current', () => {
  const report = inspect({ name: 'missing', pin: 'HEAD', sha: 'HEAD' }, '/dev/null', 'HEAD', []);
  assert.ok(report.incomplete);
  assert.equal(report.changedImports, undefined);
});
