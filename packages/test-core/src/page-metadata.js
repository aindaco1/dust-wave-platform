// Feed this check the parsed HTML so a normally escaped title is already decoded.
export function auditPageMetadata(document, route, social) {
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
  if (social) {
    const meta = key => document.querySelector('meta[property="' + key + '"],meta[name="' + key + '"]')?.getAttribute('content');
    for (const field of ['title', 'description', 'image', 'image:alt']) {
      const value = meta('og:' + field);
      if (!value?.trim() || value !== meta('twitter:' + field)) errors.push(route + ': missing or mismatched ' + field);
    }
    if (meta('twitter:card') !== 'summary_large_image') errors.push(route + ': expected large image');
    if (social.image) {
      for (const field of ['width', 'height', 'type']) {
        if (meta('og:image:' + field) !== String(social.image[field])) errors.push(route + ': incorrect image ' + field);
      }
    }
    if (social.omitOffers) {
      if (document.querySelector('meta[property^="product:"]')) errors.push(route + ': unexpected product metadata');
      for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
        try {
          JSON.parse(script.textContent, (key, value) => {
            if (key === 'offers') errors.push(route + ': unexpected offers');
            return value;
          });
        } catch { errors.push(route + ': invalid JSON-LD'); }
      }
    }
  }
  return errors;
}
