// Transactional layout only. Sites choose the fields, text alternative and trusted links.
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const lines = value => escape(value).replace(/\r\n?|\n/g, '<br>');

function destination(value, local = false) {
  const url = new URL(value);
  const preview = local && url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if ((!preview && url.protocol !== 'https:') || url.username || url.password || /[\s\\]/.test(value)) {
    throw new TypeError('invalid_notice_url');
  }
  return escape(url.href);
}

export function renderNoticeHtml(brand, { heading, blocks, language = 'en' }) {
  const { name, canvas, surface, ink, accent, logo, display } = brand;
  if (![canvas, surface, ink, accent].every(value => /^#[\da-f]{6}$/i.test(value)) ||
      !/^[a-z]{2,3}(-[a-z\d]{2,8})*$/i.test(language)) {
    throw new TypeError('invalid_notice_theme');
  }
  const title = display === 'serif' ? 'font-family:Georgia,serif;font-weight:400' :
    display === 'italic' ? 'font-weight:800;font-style:italic' : 'font-weight:700';
  const mark = logo
    ? `<img src="${destination(logo)}" alt="${escape(name)}" width="116" style="display:block;border:0;max-width:100%;height:auto;color:${ink};font-size:16px">`
    : escape(name);
  const body = blocks.map(block => {
    if (typeof block === 'string') return `<p style="margin:0 0 18px">${lines(block)}</p>`;
    if ('href' in block) {
      const style = block.primary
        ? `display:inline-block;background-color:${accent};color:${surface};padding:13px 22px;border-radius:6px;font-weight:700;text-decoration:none`
        : `color:${accent};font-weight:700;text-decoration:underline`;
      return `<p style="margin:24px 0 18px"><a href="${destination(block.href, true)}" style="${style}">${escape(block.label)}</a></p>`;
    }
    return `<p style="margin:0 0 18px"><strong style="display:block;font-size:13px;line-height:20px;color:${accent}">${escape(block.label)}</strong>${lines(block.value)}</p>`;
  }).join('\n');
  return `<!doctype html>
<html lang="${language}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(heading)}</title></head>
<body style="margin:0;background-color:${canvas}">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${canvas}">
<tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="${surface}" style="max-width:620px;table-layout:fixed">
<tr><td style="padding:28px 6% 16px;color:${ink};font:16px/1.5 Arial,Helvetica,sans-serif;overflow-wrap:anywhere;word-break:break-word">
<div style="color:${accent};${title};font-size:24px;line-height:1.2">${mark}</div>
<h1 style="margin:22px 0 24px;padding:22px 0 0;border-top:1px solid ${accent};font-size:32px;line-height:1.14;letter-spacing:-0.02em;${title}">${escape(heading)}</h1>
${body}
</td></tr></table></td></tr></table></body></html>`;
}

export function renderSignInEmail(brand, { heading, href, label, note, language }) {
  const html = renderNoticeHtml(brand, { heading, language, blocks: [{ href, label, primary: true }, note] });
  return { text: [heading, href, note].join('\n\n'), html };
}
