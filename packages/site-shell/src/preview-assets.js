// Inject the site's installed Sharp. Browser and Worker entry points have no native dependencies.
export async function validatePreview(sharp, bytes) {
  const { width, height, format } = await sharp(bytes).metadata();
  if (width !== 1200 || height !== 630 || !['jpeg', 'png'].includes(format) || bytes.length >= 5000000) {
    throw new Error('Expected a 1200×630 JPEG or PNG under 5 MB.');
  }
  return 'image/' + format;
}

export async function createPreview(sharp, source, background = '#151515') {
  const bytes = await sharp(source).rotate().resize(1200, 630, { fit: 'contain', background })
    .flatten({ background }).jpeg({ quality: 90 }).toBuffer();
  await validatePreview(sharp, bytes);
  return bytes;
}

// Operate on the generated site's quoted or minified meta attributes only.
const key = /\b(?:property|name)=["']?((?:og|twitter):[\w:]+)["'\s>]/i;
const content = /\bcontent=(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
const tag = /<meta\s[^>]*>/gi;
export function previewSource(head) {
  for (const meta of head.match(tag) || []) {
    if (meta.match(key)?.[1] === 'og:image') return meta.match(content)?.slice(1).find(Boolean);
  }
}

export function previewHead(head, image) {
  const fields = { 'og:image': image, 'og:image:secure_url': image, 'og:image:type': 'image/jpeg',
    'og:image:width': '1200', 'og:image:height': '630', 'twitter:image': image,
    'twitter:card': 'summary_large_image' };
  const missing = new Set(Object.keys(fields));
  let html = head.replace(tag, meta => {
    const name = meta.match(key)?.[1];
    if (!fields[name]) return meta;
    missing.delete(name);
    return meta.replace(content, () => 'content="' + fields[name] + '"');
  });
  for (const name of missing) {
    const attr = name.startsWith('og:') ? 'property' : 'name';
    html += '<meta ' + attr + '="' + name + '" content="' + fields[name] + '">';
  }
  return html;
}
