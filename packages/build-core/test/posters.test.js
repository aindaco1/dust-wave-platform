import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPosters } from '../src/posters.js';

test('poster jobs reuse one page, only load approved assets and close on failure', async () => {
  const calls = [];
  let handle;
  const page = {
    async route(_, fn) { handle = fn; },
    async goto(origin) {
      for (const url of [origin, origin + 'art.jpg', origin + 'secret', 'https://other.test/art.jpg']) {
        await handle({ request: () => ({url: () => url}), fulfill: options => calls.push(options.path || options.body),
          abort: () => calls.push('denied') });
      }
    },
    async evaluate() {}, async setViewportSize() {}, async screenshot() { return new Uint8Array(); }
  };
  const options = {
    launch: async () => ({newPage: async () => page, close: async () => calls.push('closed')}),
    html: 'template', assets: new Map([['art.jpg', 'approved']]), jobs: [{}, {}],
    write: () => calls.push('saved')
  };
  await assert.rejects(renderPosters(options), /Unapproved poster/);
  assert.deepEqual(calls, ['template','approved','denied','denied','closed']);
  calls.length = 0;
  page.goto = async () => calls.push('open');
  await renderPosters(options);
  assert.deepEqual(calls, ['open','saved','saved','closed']);
});
