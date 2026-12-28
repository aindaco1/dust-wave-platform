import { readCsvRows } from '../../packages/document-core/src/csv.js';
import { escapeHtml } from '../../packages/digest-core/src/index.js';

const size = { width: 1920, height: 1080 };
export const video = { fps: 30, frameCount: 240, viewport: size, shell: size };

export function readSeries(csv) {
  const { rows, issues } = readCsvRows(csv.replace(/^\uFEFF/, ''), {
    maxChars: 8192, maxColumns: 2, maxRows: 61, maxCellChars: 30
  });
  if (issues.length || rows.length < 3) throw new Error('Expected two CSV headings and 2–60 complete rows.');
  const [[category, metric], ...data] = rows.map((row, index) => {
    const fields = row.map(field => field.trim());
    if (fields.length !== 2 || fields.some(field => !field || /[\p{Cc}\p{Cs}\uFFFE\uFFFF]/u.test(field))) {
      throw new Error(`Expected two nonempty, single-line fields in row ${index + 1}.`);
    }
    return fields;
  });
  const points = data.map(([label, value], i) => {
    if (label.length > 18 || value.length > 10 || !/^\d+(?:\.\d+)?$/.test(value)) {
      throw new Error(`Row ${i + 2} needs a short label and a nonnegative decimal value.`);
    }
    return { label, value };
  });
  return { category, metric, points, maximum: Math.max(...points.map(p => Number(p.value))) };
}

// The sweep moves continuously. Each readout stays on an observed value.
export function chartFrame({ category, metric, points, maximum }, frame) {
  if (!Number.isInteger(frame) || frame < 0 || frame >= video.frameCount) throw new RangeError('Invalid frame');
  const progress = Math.min(1, frame / (video.frameCount - video.fps));
  const index = Math.min(points.length - 1, Math.floor(progress * points.length));
  const current = points[index];
  const ink = '#182823', accent = '#df522e';
  const left = 252, width = 1548, step = width / points.length, floor = 855;
  const barWidth = Math.min(180, step * 0.76);
  const center = i => left + (i + 0.5) * step;
  const bars = points.map(({value}, i) => {
    const height = 508 * Number(value) / (maximum || 1);
    const fill = i === index ? accent : i < index ? ink : '#cdd6cf';
    return `<rect x="${center(i) - barWidth / 2}" y="${floor - height}" width="${barWidth}" height="${height}" fill="${fill}"/>`;
  }).join('');
  const crowded = points.some(item => item.label.length * 31 > step);
  const labels = points.map((p, i) => {
    if (crowded && i !== 0 && i !== points.length - 1) return '';
    const anchor = crowded ? (i === 0 ? 'start' : 'end') : 'middle';
    const x = crowded ? (i === 0 ? left : left + width) : center(i);
    return `<text x="${x}" y="942" text-anchor="${anchor}">${escapeHtml(p.label)}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" role="img">
    <title>${escapeHtml(metric)} — ${escapeHtml(current.label)} · ${current.value}</title>
    <rect x="32" y="32" width="1856" height="1016" rx="44" fill="#faf9f3"/>
    <g font-family="Helvetica Neue,Arial,sans-serif" font-size="31" fill="${ink}">
      <text x="122" y="147" fill="#536760">${escapeHtml(category)}</text>
      <text x="120" y="254" font-family="Georgia,serif" font-size="${Math.min(100, 1110 / metric.length)}">${escapeHtml(metric)}</text>
      <g text-anchor="end">
        <text x="1800" y="147" fill="#536760">${escapeHtml(current.label)}</text>
        <text x="1800" y="254" font-size="${Math.min(100, 650 / current.value.length)}" font-weight="bold">${current.value}</text>
        <text x="223" y="866">0</text>
        ${maximum ? `<text x="223" y="358" font-size="${Math.min(31, 170 / String(maximum).length)}">${maximum}</text>` : ''}
      </g>
      <path d="M252 347H1800 M252 601H1800 M252 855H1800" fill="none" stroke="#cdd6cf" stroke-width="2"/>
      ${bars}
      <rect x="${left}" y="866" width="${width * progress}" height="6" fill="${accent}"/>
      ${labels}
    </g>
  </svg>`;
}
