import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

// Compare the completed directory with the consumer's explicit release list.
export function assertPreviewFiles(root, files) {
  const pending = new Set(files);
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    const name = relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/');
    if (entry.isDirectory()) continue;
    if (!entry.isFile() || !pending.delete(name)) throw Error('Unexpected preview file: ' + name);
  }
  if (pending.size) throw Error('Missing preview file: ' + pending.values().next().value);
}
