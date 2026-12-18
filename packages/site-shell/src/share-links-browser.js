(function (scope) {
  'use strict';
  if (scope.DustWaveShareLinks) return;

  // Ask for a server, not an account or an arbitrary redirect target.
  function serverOrigin(value) {
    const host = value.trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');
    if (!/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host)) return '';
    const labels = host.split(':')[0].split('.');
    if (labels.length < 2 || labels.some(label => !label || label.startsWith('-') || label.endsWith('-'))) return '';
    try {
      return new URL('https://' + host).origin;
    } catch {
      return '';
    }
  }

  function createShareLinks({ title, url, text: message }) {
    const page = new URL(url);
    if (!['http:', 'https:'].includes(page.protocol) || page.username || page.password) {
      throw new TypeError('Expected a public HTTP or HTTPS URL without credentials.');
    }
    const subject = title.replace(/[\r\n]+/g, ' ').trim();
    const name = encodeURIComponent(subject);
    const link = encodeURIComponent(page.href);
    const post = encodeURIComponent(message?.trim() || subject);
    const text = post ? post + '%20' + link : link;
    return {
      bluesky: 'https://bsky.app/intent/compose?text=' + text,
      x: 'https://twitter.com/intent/tweet?text=' + post + '&url=' + link,
      threads: 'https://www.threads.net/intent/post?text=' + text,
      linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + link,
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + link,
      reddit: 'https://www.reddit.com/submit?url=' + link + '&title=' + name,
      sms: 'sms:?&body=' + text,
      email: 'mailto:?subject=' + name + '&body=' + text,
      mastodon(instance) {
        const origin = serverOrigin(instance);
        return origin ? origin + '/share?text=' + text : '';
      }
    };
  }

  Object.defineProperty(scope, 'DustWaveShareLinks', { value: Object.freeze({ createShareLinks }) });
})(globalThis);
