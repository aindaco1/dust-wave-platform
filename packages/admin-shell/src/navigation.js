import { escapeAttribute } from './html-attribute.js';

// Build ordinary links for dashboards whose sections are separate documents.
export function renderAdminNavigation(links, current, label = 'Dashboard') {
  const seen = new Set();
  const items = links.map(([href, text]) => {
    if (typeof href !== 'string' || !/^\/(?!\/)[^\s\\\x00-\x1f]*$/.test(href) || seen.has(href)) {
      throw new TypeError('Expected unique root-relative admin links');
    }
    seen.add(href);
    const active = href === current ? ' aria-current="page"' : '';
    return `<a href="${escapeAttribute(href)}"${active}>${escapeAttribute(text)}</a>`;
  });
  if (!seen.has(current)) throw new TypeError('Missing current admin page');
  return `<nav aria-label="${escapeAttribute(label)}">${items.join('')}</nav>`;
}
