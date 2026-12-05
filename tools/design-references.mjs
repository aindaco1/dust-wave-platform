import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const configured = process.env.DUSTWAVE_DESIGN_REFERENCES;
const library = configured
  ? resolve(configured)
  : fileURLToPath(new URL('../../dust-wave-design-references/', import.meta.url));
const cli = resolve(library, 'bin/design.mjs');
if (existsSync(cli)) {
  await import(pathToFileURL(cli).href);
} else {
  console.error('Could not find @dustwave/design-references at ' + library);
  console.error('Place the library beside dust-wave-platform or set DUSTWAVE_DESIGN_REFERENCES to its directory.');
  process.exitCode = 1;
}
