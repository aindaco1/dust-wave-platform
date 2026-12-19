// Post-process only public HTML selected by the site. Never fetch remote or unpublished images.
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve, sep } from 'node:path';
import { createPreview, previewHead, previewSource } from '../src/preview-assets.js';

const [dir, marker, background, fallback] = process.argv.slice(2);
if (!dir || !marker) throw new Error('Supply an output directory and public share marker.');
const sharp = createRequire(resolve('package.json'))('sharp');
const root = await realpath(dir);
const cache = new Map();
let pages = 0;
for (const file of await readdir(root, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || !file.name.endsWith('.html')) continue;
  const path = join(file.parentPath, file.name);
  const html = await readFile(path, 'utf8');
  if (!html.includes(marker)) continue;
  const end = html.indexOf('</head>');
  if (end < 0) throw new Error('Missing head in ' + path);
  const head = html.slice(0, end);
  const url = new URL(previewSource(head) || fallback);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid image URL');
  const source = await realpath(join(root, decodeURIComponent(url.pathname)));
  if (!source.startsWith(root + sep)) throw new Error('Preview source outside build directory');
  if (!cache.has(source)) {
    const bytes = await createPreview(sharp, source, background);
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 20);
    const asset = '/assets/social/' + hash + '.jpg';
    await mkdir(join(root, 'assets/social'), { recursive: true });
    await writeFile(join(root, asset), bytes);
    cache.set(source, asset);
  }
  await writeFile(path, previewHead(head, url.origin + cache.get(source)) + html.slice(end));
  pages++;
}
if (!pages) throw new Error('No public share pages matched ' + marker);
console.log('Verified %d large previews across %d public pages', cache.size, pages);
