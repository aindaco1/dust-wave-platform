import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const platform = fileURLToPath(new URL('../', import.meta.url));
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024
}).trim();
const read = (repo, ref, file) => git(repo, 'show', ref + ':' + file);
const manifest = (ref, dir = '') => JSON.parse(read(platform, ref, dir + 'package.json'));
const link = 'shared/dust-wave-platform';

function localRepositories(root) {
  return readdirSync(root).filter(name => existsSync(join(root, name, '.git'))).map(name => {
    const dir = join(root, name);
    const sha = git(dir, 'rev-parse', 'HEAD');
    const pin = git(dir, 'ls-tree', sha, link).match(/^160000 commit ([a-f0-9]+)/)?.[1];
    return { name, sha, pin };
  });
}

// One read-only query per page. Never check out, update, or fetch a repository.
function githubRepositories(owner) {
  const query = `query($owner:String!, $endCursor:String) {
    repositoryOwner(login:$owner) { repositories(first:50, after:$endCursor, ownerAffiliations:OWNER) {
      pageInfo { hasNextPage endCursor }
      nodes { name defaultBranchRef { target { oid } }
        object(expression:"HEAD:shared") { ... on Tree { entries { name type oid } } }
        pullRequests(first:20, states:OPEN) { nodes { title url headRefName } }
      }
    } }
  }`;
  const pages = JSON.parse(execFileSync('gh', ['api','graphql','--paginate','--slurp',
    '-f','query=' + query,'-f','owner=' + owner], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }));
  return pages.flatMap(page => page.data.repositoryOwner.repositories.nodes).map(repo => ({
    name: repo.name, sha: repo.defaultBranchRef?.target.oid,
    pin: repo.object?.entries.find(e => e.name === 'dust-wave-platform' && e.type === 'commit')?.oid,
    pullRequests: repo.pullRequests.nodes.filter(pr => /platform/i.test(pr.title + ' ' + pr.headRefName)).map(pr => pr.url)
  }));
}

export function usedChanges(source, files) {
  const paths = new Set();
  for (const [, pkg, entry] of source.matchAll(/(?:@dustwave\/|packages\/)([\w-]+)\/(?:src\/|bin\/|styles\/)?([\w.-]+)/g)) {
    paths.add(pkg + '/' + entry.replace(/\.(?:m?js|scss)$/, ''));
  }
  return files.filter(file => {
    const parts = file.match(/^packages\/([^/]+)\/(?:src|styles|bin)\/([^/]+)\.(?:m?js|scss)$/);
    if (parts) return paths.has(parts[1] + '/' + parts[2]);
    const area = file.split('/')[0];
    return ['desktop','native','support','qt'].includes(area) && source.includes(link + '/' + area);
  });
}

export function inspect(repo, root, target, notes) {
  const { name, pin, sha } = repo;
  const dir = join(root, name);
  try {
    repo.version = manifest(pin).version;
    const changed = git(platform, 'diff', '--name-only', pin, target, '--', 'packages','desktop','native','support','qt').split('\n');
    const boundary = notes.findIndex(note => note.startsWith(repo.version + ' '));
    repo.available = boundary < 0 ? null : notes.slice(0, boundary).map(note => note.split(' ')[0]);
    if (!existsSync(join(dir, '.git'))) throw Error();
    const files = git(dir, 'ls-tree', '-r', '--name-only', sha).split('\n');
    const source = git(dir, 'grep', '-IhE', 'dust-wave-platform|@dustwave/|packages/[^/]+/(src|styles|bin)/',
      sha, '--', ':!*.md', ':!*lock.json', ':!*.lock');
    repo.changedImports = usedChanges(source, changed);
    repo.versions = {};
    for (const pkg of new Set([...source.matchAll(/(?:packages\/|@dustwave\/)([\w-]+)/g)].map(m => m[1]))) {
      const prefix = 'packages/' + pkg + '/';
      if (!changed.includes(prefix + 'package.json')) continue;
      const to = manifest(target, prefix).version;
      const from = git(platform, 'ls-tree', pin, prefix + 'package.json') ? manifest(pin, prefix).version : null;
      if (from !== to) repo.versions[pkg] = { from, to };
    }
    repo.tooling = [];
    if (files.includes('package-lock.json')) {
      const locked = JSON.parse(read(dir, sha, 'package-lock.json')).packages || {};
      for (const [path, pkg] of Object.entries(locked)) {
        if (path.startsWith(link + '/packages/') && pkg.version) {
          const expected = manifest(pin, path.slice(link.length + 1) + '/').version;
          if (pkg.version !== expected) repo.tooling.push({ key: path, actual: pkg.version, expected });
        }
      }
      for (const pkg of ['build-core', 'release-core']) {
        if (!source.includes(pkg)) continue;
        for (const [key, expected] of Object.entries(manifest(target, 'packages/' + pkg + '/').dependencies || {})) {
          const actual = locked['node_modules/' + key]?.version;
          if (actual && actual !== expected) repo.tooling.push({ key, actual, expected });
        }
      }
    }
  } catch {
    repo.incomplete = repo.version ? 'Check local consumer revision and manifests' : 'Platform pin unavailable locally';
  }
  return repo;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { root: { type: 'string' }, owner: { type: 'string' }, ref: { type: 'string' } } });
  const root = resolve(values.root || join(platform, '..'));
  const target = git(platform, 'rev-parse', '--verify', '--end-of-options', (values.ref || 'HEAD') + '^{commit}');
  const notes = read(platform, target, 'CHANGELOG.md').split(/^## /m).slice(1);
  const repos = values.owner ? githubRepositories(values.owner) : localRepositories(root);
  const consumers = repos.filter(r => r.pin).map(r => inspect(r, root, target, notes));
  const releases = Object.fromEntries(notes.filter(note => consumers.some(c => c.available?.includes(note.split(' ')[0])))
    .map(note => [note.split(' ')[0], note.split('\n').slice(1).join('\n').trim()]));
  console.log(JSON.stringify({ target, version: manifest(target).version, consumers, releases }, null, 2));
}
