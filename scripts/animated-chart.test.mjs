import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseHTML } from 'linkedom';
import { chartFrame, readSeries, video } from '../examples/animated-chart/chart.mjs';

test('the sample advances in input order, seeks deterministically and holds the last reading', () => {
  const series = readSeries(readFileSync(new URL('../examples/animated-chart/sample.csv', import.meta.url), 'utf8'));
  const last = video.frameCount - 1;
  const reading = frame => parseHTML(chartFrame(series, frame)).document.querySelector('title').textContent;
  const first = reading(0);
  assert.match(first, /Jan.*120/);
  assert.match(reading(last), /Dec.*348/);
  assert.equal(chartFrame(series, last), chartFrame(series, last - video.fps + 1));
  assert.equal(new Set(Array.from({length: last + 1}, (_, i) => reading(i))).size, 12);
  assert.equal(reading(0), first);
  for (const frame of [-1, 1.5, last + 1]) assert.throws(() => chartFrame(series, frame), RangeError);
});

test('quoted labels and headings stay text, zeroes and decimal precision survive', () => {
  const series = readSeries('\uFEFFGroup,Arts & crafts\r\n"One, <image/>",0\r\nTwo,0.00\r\n');
  const first = chartFrame(series, 0);
  assert.match(first, /Arts &amp; crafts/);
  assert.match(first, /One, &lt;image\/&gt;/);
  assert.doesNotMatch(first, /NaN|Infinity|<image/);
  assert.match(chartFrame(series, video.frameCount - 1), /0\.00/);
});

test('incomplete, oversized and invalid input cannot become a partial chart', () => {
  for (const csv of ['','A,B\na,1', 'A,B\na,1\nb,2\n"c,3', 'A,B\na,1\nb,2,3',
    'A,B\na,1\n,0', 'A,B\n' + 'a,1\n'.repeat(61), 'A,B\na,1\n' + 'x'.repeat(100) + ',2']) {
    assert.throws(() => readSeries(csv));
  }
  for (const bad of ['', ' ', '-1', 'Infinity', '0x10', '1,200', '12%', '1x']) {
    assert.throws(() => readSeries('A,B\na,1\nb,' + bad));
  }
});
