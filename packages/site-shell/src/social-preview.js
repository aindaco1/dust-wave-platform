// The caller owns visibility and decides which fields and URLs may be public.
const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  .replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function socialPreview({ url, title, description, image, imageAlt, width, height }) {
  for (const value of [url, image]) {
    const parsed = new URL(value);
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new TypeError('Expected an HTTP(S) preview URL without credentials.');
    }
  }
  const fields = { title, description, image, 'image:alt': imageAlt || title };
  const og = { ...fields, url, type: 'website' };
  if (Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0) {
    og['image:width'] = width;
    og['image:height'] = height;
  }
  const tags = (attribute, prefix, values) => Object.entries(values)
    .map(([key, value]) => `<meta ${attribute}="${prefix}:${key}" content="${escape(value)}">`).join('');
  return tags('property', 'og', og) + tags('name', 'twitter', { card: 'summary_large_image', ...fields });
}
