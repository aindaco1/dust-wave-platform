import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const checks = ['node', 'inventory', 'jekyll', 'native', 'desktop', 'support', 'display', 'qt'];
const jekyllPackages = JSON.parse(readFileSync(new URL('../examples/recipes/jekyll-site/platform-packages.json', import.meta.url)));

export function changedPaths(event, base, head, cwd = process.cwd()) {
  const commit = value => /^[a-f0-9]{40}$/.test(value) && !/^0+$/.test(value);
  if (!commit(base) || !commit(head) || !['pull_request', 'push'].includes(event)) return null;
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    // Exclude unrelated base-branch changes on PRs. A rewritten push needs full CI.
    const start = git('merge-base', base, head).trim();
    if (event === 'push' && start !== base) return null;
    // Include both sides of renames. A NUL delimiter preserves unusual filenames.
    return git('diff', '--name-only', '-z', '--no-renames', start, head, '--').split('\0').filter(Boolean);
  } catch {
    return null;
  }
}

export function selectChecks(paths) {
  if (!paths) return new Set(checks);
  const jobs = new Set();
  for (const path of paths) {
    const [root, name] = path.split('/');
    if (path === '.github/workflows/ci.yml' || /^scripts\/ci-scope(\.test)?\.mjs$/.test(path)) return new Set(checks);
    if (path === 'scripts/test-native-version.sh' || root === 'native') jobs.add('native');
    else if (path === 'scripts/test-desktop-version.sh' || root === 'desktop') jobs.add('desktop');
    else if (root === 'support') jobs.add('support').add('desktop');
    else if (root === 'qt') jobs.add('qt');
    else if (path.startsWith('tools/macos-display/')) jobs.add('display');
    else if (root === 'packages') {
      jobs.add('node');
      if (name === 'inventory-core') jobs.add('inventory');
      if (Object.hasOwn(jekyllPackages, name)) jobs.add('jekyll');
    } else if (path.startsWith('examples/recipes/jekyll-site/')) jobs.add('jekyll');
    else if (['scripts/test-recipes.mjs', 'examples/recipes/check-pin.mjs'].includes(path)) jobs.add('node').add('jekyll');
    else if (['examples', 'scripts', 'tools', 'package.json', 'package-lock.json', 'README.md', 'CHANGELOG.md'].includes(root)) jobs.add('node');
    // These stacks already have separate path-filtered workflows.
    else if (['blood', 'drift', 'gpui', 'docs', 'LICENSE', 'AGENTS.md', '.gitignore', '.github'].includes(root)) continue;
    else return new Set(checks);
  }
  return jobs;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_EVENT_NAME, BASE_SHA, HEAD_SHA, GITHUB_OUTPUT } = process.env;
  const paths = changedPaths(GITHUB_EVENT_NAME, BASE_SHA, HEAD_SHA);
  if (!paths) console.warn('No reliable comparison. Running the full CI matrix.');
  const selected = selectChecks(paths);
  const outputs = checks.map(name => `${name}=${selected.has(name)}\n`).join('');
  console.log(outputs);
  appendFileSync(GITHUB_OUTPUT, outputs);
}
