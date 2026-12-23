import test from 'node:test';
import assert from 'node:assert/strict';
import { captionMetrics, inspectCaptions } from '../src/caption-metrics.js';

test('Spanish accents, emoji clusters and CRLF are rendered units', () => {
  assert.deepEqual(captionMetrics('¿Si\u0301?\r\n🎬👩🏾‍💻'), {lines:2, longestLine:4, characters:7});
});
test('nested intersections, touching endpoints, original order and media end', () => {
  const sample = [[2,3],[0,10],[4,5],[10,20]].map(([start,end]) => Object.freeze({start,end,text:'hola'}));
  const report = inspectCaptions(Object.freeze(sample), 19);
  assert.deepEqual(report.map(r=>r.overlaps), [true,true,true,false]);
  assert.deepEqual(report.map(r=>r.outOfOrder), [false,true,false,false]);
  assert.deepEqual(report.map(r=>r.outside), [false,false,false,true]);
  assert.equal(report[3].charactersPerSecond, 400);
  assert.deepEqual(inspectCaptions([]), []);
  assert.throws(()=>inspectCaptions([{start:1,end:1,text:''}]), RangeError);
});
test('paired translations can cross a reading threshold at identical timings', () => {
  const rate = text => inspectCaptions([{text,start:0,end:2000}])[0].charactersPerSecond;
  assert.ok(rate('Meet us by the back door.') < 20);
  assert.ok(rate('Nos vemos junto a la puerta de la parte de atrás.') > 17);
});

test('translated length stress just beyond the two-line budget', () => {
  // Approximate 90th percentile length ratio from the paired metadata sample.
  // This checks display pressure only. There is no inference about cue timing.
  const en = 'a'.repeat(38);
  const es = 'ñ'.repeat(Math.round(en.length * 1.134));
  const [first, second] = inspectCaptions([en,es].map((line,i) =>
    ({ start: i*5000, end: (i+1)*5000, text: line+'\n'+line })));
  assert.equal(first.longestLine, 38);
  assert.equal(second.longestLine, 43);
  assert.ok(first.charactersPerSecond < 17 && second.charactersPerSecond > 17);
});
