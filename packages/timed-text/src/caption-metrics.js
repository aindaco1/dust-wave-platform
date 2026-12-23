const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export function characterCount(text) {
  let count = 0;
  for (const _ of segmenter.segment(text)) count++;
  return count;
}

/** Measure visible text only. The caller owns markup, language and display limits. */
export function captionMetrics(text) {
  const lines = text.split(/\r\n?|\n/);
  let longestLine = 0;
  let characters = lines.length - 1; // A line break stands for a word space.
  for (const line of lines) {
    const length = characterCount(line);
    characters += length;
    longestLine = Math.max(longestLine, length);
  }
  return { characters, longestLine, lines: lines.length };
}

/** Preserve source order and indexes. Half-open intervals may touch. */
export function inspectCaptions(cues, durationMs = Infinity) {
  if (!(durationMs >= 0) || typeof durationMs !== 'number') throw new RangeError('Invalid media duration');
  let latestStart = -Infinity;
  const metrics = cues.map(({ start, end, text }) => {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new RangeError('Invalid caption interval');
    const size = captionMetrics(text);
    const outOfOrder = start < latestStart;
    latestStart = Math.max(start, latestStart);
    return { ...size, charactersPerSecond: size.characters * 1000 / (end - start),
      outside: start < 0 || end > durationMs, outOfOrder, overlaps: false };
  });
  const order = cues.map((_, i) => i);
  if (metrics.some(m => m.outOfOrder)) order.sort((a,b) => cues[a].start - cues[b].start);
  let furthest;
  for (const i of order) {
    if (furthest !== undefined && cues[i].start < cues[furthest].end) {
      metrics[i].overlaps = metrics[furthest].overlaps = true;
    }
    if (furthest === undefined || cues[i].end > cues[furthest].end) furthest = i;
  }
  return metrics;
}
