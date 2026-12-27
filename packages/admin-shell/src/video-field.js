// Only build links from a validated provider and public ID. Never forward pasted query strings.
export function resolveVideoLink(provider, value) {
  let id = value.trim();
  if (id.includes('/')) {
    let url;
    try { url = new URL(id); } catch { return null; }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const host = url.hostname.replace(/^www\./, '');
    const path = url.pathname.replace(/\/$/, '');
    if (provider === 'youtube') {
      if (host === 'youtu.be') id = path.slice(1);
      else if (['youtube.com','m.youtube.com'].includes(host) && path === '/watch') id = url.searchParams.get('v') || '';
      else if (['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host)) id = path.match(/^\/(?:shorts|embed|live)\/([^/]+)$/)?.[1] || '';
      else return null;
    } else if (provider === 'vimeo' && ['vimeo.com','player.vimeo.com'].includes(host)) {
      id = path.replace(/^\/(?:video\/)?/, '');
    } else if (provider === 'instagram' && host === 'instagram.com') {
      id = path.match(/^\/(?:p|reel)\/([^/]+)$/)?.[1] || '';
    } else return null;
  }
  if (provider === 'youtube' && /^[\w-]{11}$/.test(id)) return {id,href:'https://www.youtube.com/watch?v='+id};
  if (provider === 'vimeo' && /^\d{1,15}$/.test(id)) return {id,href:'https://vimeo.com/'+id};
  if (provider === 'instagram' && /^[\w-]{1,64}$/.test(id)) return {id,href:'https://www.instagram.com/p/'+id+'/'};
  return null;
}

export function syncVideoField(input, link, provider, invalidMessage) {
  const video = resolveVideoLink(provider,input.value);
  input.setCustomValidity(input.value && !video ? invalidMessage : '');
  link.hidden = !video;
  if (video) {
    if (input.value !== video.id) input.value = video.id;
    link.href = video.href;
  } else link.removeAttribute('href');
}
