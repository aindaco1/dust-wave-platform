// Source-preserving editing. The caller owns the parser, editable keys and validation.
function requireShape(valid) {
  if (!valid) throw new TypeError('Unsupported or ambiguous source. The original was kept.');
}
function same(a, b) {
  if (Object.is(a, b)) return true;
  return !!a && !!b && typeof a === 'object' && typeof b === 'object' &&
    Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(k => Object.hasOwn(b, k) && same(a[k], b[k]));
}

export function openFrontmatter(source, yaml) {
  const m = /^(---[ \t]*\r?\n)([\s\S]*?)(^---[ \t]*(?:\r?\n|$))([\s\S]*)$/m.exec(source);
  requireShape(m?.index === 0);
  const [, start, text, end, body] = m;
  const doc = yaml.parseDocument(text, { uniqueKeys: true });
  requireShape(!doc.errors.length && !doc.warnings.length && yaml.isMap(doc.contents));
  const data = doc.toJS({ maxAliasCount: 0 });
  const nl = start.endsWith('\r\n') ? '\r\n' : '\n';

  function patch(changes, nextBody = body) {
    const edits = [];
    const expected = { ...data };
    let append = '';
    for (const [key, value] of Object.entries(changes)) {
      if (same(data[key], value)) continue;
      requireShape(/^[a-zA-Z][\w-]*$/.test(key) && value !== undefined);
      expected[key] = value;
      const node = doc.contents.get(key, true);
      const encoded = JSON.stringify(value);
      if (!node) {
        append += key + ': ' + encoded + nl;
        continue;
      }
      requireShape(yaml.isScalar(node) || yaml.isSeq(node) || yaml.isMap(node));
      let [a, b] = node.range;
      const block = !yaml.isScalar(node) && !node.flow;
      if (block) a = text.lastIndexOf('\n', a) + 1;
      const prefix = block ? '  ' : a === b ? ' ' : '';
      edits.push([a, b, prefix + encoded + (a !== b && text[b - 1] === '\n' ? nl : '')]);
    }
    let result = text;
    for (const [a, b, value] of edits.sort((x, y) => y[0] - x[0])) {
      result = result.slice(0, a) + value + result.slice(b);
    }
    if (!edits.length && !append && nextBody === body) return source;
    const output = start + result + append + end + nextBody;
    const after = openFrontmatter(output, yaml);
    requireShape(same(after.data, expected) && after.body === nextBody);
    return output;
  }
  return { data, body, patch };
}

// Keep offsets in the original string, including CRLF. Never offer script or embed text.
export function proseRegions(body) {
  const ranges = [];
  const protectedBlock = /<!--[\s\S]*?(?:-->|$)|<(script|style|iframe|video|audio|pre|code|svg|template|object|blockquote)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)|\x60\x60\x60[\s\S]*?(?:\x60\x60\x60|$)|\{%[\s\S]*?(?:%\}|$)|\{\{[\s\S]*?(?:\}\}|$)/gi;
  const masked = body.replace(protectedBlock, part => '#'.repeat(part.length));
  for (const match of masked.matchAll(/[^\r\n]+/g)) {
    const text = match[0].trim();
    if (!text || /[<>]|#{3}|!\[|^(\s*[-*+]\s|#|>|---|~~~|[|])/.test(text) || !/[\p{L}\p{N}]/u.test(text)) continue;
    const start = match.index + match[0].indexOf(text);
    if (body.slice(start, start + text.length) === text) ranges.push({ start, end: start + text.length, text });
  }
  return ranges;
}
