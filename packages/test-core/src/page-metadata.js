// Feed this check the parsed HTML so a normally escaped title is already decoded.
export function auditPageMetadata(document, route) {
  const errors = [];
  const title = document.querySelector('title')?.textContent.trim() || '';
  if (!title) errors.push(`${route}: missing title`);

  const punctuation = { '&amp;': '&', '&#39;': "'", '&quot;': '"' };
  const decoded = title.replace(/&(?:amp|#39|quot);/g, entity => punctuation[entity]);
  const heading = document.querySelector('h1')?.textContent.trim();
  if (heading && decoded.includes(heading) && !title.includes(heading)) {
    errors.push(`${route}: page heading appears double-escaped in title`);
  }

  for (const [selector, label] of [
    ['meta[property="og:title"]', 'og:title'],
    ['meta[property="og:url"]', 'og:url'],
    ['meta[property="og:image"]', 'og:image'],
    ['meta[name="twitter:card"]', 'twitter:card'],
    ['meta[name="twitter:title"]', 'twitter:title']
  ]) {
    if (!document.querySelector(selector)?.getAttribute('content')) {
      errors.push(`${route}: missing ${label}`);
    }
  }
  return errors;
}
