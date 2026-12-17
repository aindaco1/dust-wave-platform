import test from 'node:test';
import assert from 'node:assert/strict';
import { applyTextScale, waitForStableRendering } from '../src/rendering.js';

test('text scaling uses a routed same-origin stylesheet and waits for rendering',async()=>{
  const calls=[];
  const page={route:async(pattern,handler)=>{calls.push(pattern);await handler({fulfill:async value=>calls.push(value)});},
    addStyleTag:async value=>calls.push(value),evaluate:async(_callback,timeout)=>calls.push(timeout)};
  await applyTextScale(page,200,{pathPrefix:'/__store-text-scale-'});
  assert.deepEqual(calls,['**/__store-text-scale-200.css',{contentType:'text/css',body:':root { font-size: 200% !important; }'},{url:'/__store-text-scale-200.css'},2000]);
  await assert.rejects(applyTextScale(page,NaN),RangeError);
  await assert.rejects(applyTextScale(page,200,{pathPrefix:'https://other/'}),TypeError);
});
test('font rejection still permits two animation frames',async()=>{
  const oldDocument=globalThis.document, oldWindow=globalThis.window;
  let frames=0;
  globalThis.document={fonts:{ready:Promise.reject(Error('font'))}};
  globalThis.window={setTimeout,requestAnimationFrame:resolve=>{frames++;resolve();}};
  try { await waitForStableRendering({evaluate:(callback,arg)=>callback(arg)},1); assert.equal(frames,2); }
  finally {globalThis.document=oldDocument;globalThis.window=oldWindow;}
});

import { axeViolations } from '../src/rendering.js';

test('axe uses the caller script, preserves optional tags and reports scoped failures', async () => {
  let loaded = false;
  let options;
  const page = {
    route: async (_, handle, config) => {
      assert.equal(config.times, 1);
      await handle({ fulfill: ({path}) => assert.equal(path, '/pinned/axe.js') });
    },
    addScriptTag: async ({url}) => { assert.equal(url, '/__axe-core.js'); loaded = true; },
    evaluate: async (fn, arg) => {
      if (!arg) return loaded;
      if (typeof arg === 'number') return;
      const document = { querySelector: selector => selector === '#cart' ? 'cart' : null };
      const window = { axe: { run: async (root, config) => {
        assert.equal(root, 'cart');
        options = config;
        return { violations: [{id: 'name', nodes:[{target:['button'], failureSummary:'missing'}]}] };
      } } };
      return Function('window', 'document', 'return (' + fn + ')')(window, document)(arg);
    }
  };
  const rows = await axeViolations(page, { scriptPath: '/pinned/axe.js', selector:'#cart', tags:['wcag2a'] });
  assert.deepEqual(rows, [{id:'name', failures:[{target:['button'], failureSummary:'missing'}]}]);
  assert.deepEqual(options.runOnly.values, ['wcag2a']);
  await axeViolations(page, {selector:'#cart'});
  assert.equal(options.runOnly, undefined);
  await assert.rejects(axeViolations(page, {selector:'#missing'}), /Missing axe context/);
});

import { installShareProbe } from '../src/rendering.js';

test('share probe records cancellation separately from manual fallback', async () => {
  const window = {}, navigator = {};
  const install = Function('window','navigator','return (' + installShareProbe + ')')(window,navigator);
  install({cancelNext:true});
  const item = {title:'Test',url:'https://example.test/'};
  await assert.rejects(navigator.share(item), {name:'AbortError'});
  await navigator.share(item);
  await navigator.clipboard.writeText(item.url);
  assert.deepEqual(window.shareProbe.calls, [item,item,item.url]);
  install({native:false,clipboard:false});
  assert.equal(navigator.share, undefined);
  assert.equal(navigator.clipboard, undefined);
});
