import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/share-links-browser.js';

const { createShareLinks } = globalThis.DustWaveShareLinks;
const title = 'From $15 · ¿A & B? + "C" #2';
const url = 'https://example.org/portfolio/shop/a%20b/?edition=1&lang=es#art';
const text = title + ' ' + url;

test('share destinations encode the supplied public URL and title exactly once', () => {
  const links = createShareLinks({ title, url });
  for (const [link, destination, params] of [
    [links.bluesky, 'https://bsky.app/intent/compose', { text }],
    [links.x, 'https://twitter.com/intent/tweet', { text: title, url }],
    [links.threads, 'https://www.threads.net/intent/post', { text }],
    [links.linkedin, 'https://www.linkedin.com/sharing/share-offsite/', { url }],
    [links.facebook, 'https://www.facebook.com/sharer/sharer.php', { u: url }],
    [links.reddit, 'https://www.reddit.com/submit', { url, title }],
    [links.email, 'mailto:', { subject: title, body: text }],
    [links.mastodon('https://SOCIAL.example.org/'), 'https://social.example.org/share', { text }],
    [links.mastodon(' social.example.org:8443 '), 'https://social.example.org:8443/share', { text }]
  ]) {
    assert.equal(link.split('?')[0], destination);
    assert.deepEqual(Object.fromEntries(new URL(link).searchParams), params);
  }
  assert.ok(!links.email.includes('+'), 'spaces in mailto fields use percent escapes');
});

test('links require an explicit web URL without credentials and a single-line title', () => {
  for (const invalid of [undefined, '', '/relative', 'javascript:alert(1)', 'file:///etc', 'https://me@example.org']) {
    assert.throws(() => createShareLinks({ title, url: invalid }), TypeError);
  }
  const links = createShareLinks({ title: 'A\r\nBcc: test@example.org', url: 'http://localhost:8080/' });
  assert.equal(new URL(links.email).searchParams.get('subject'), 'A Bcc: test@example.org');
});

test('Mastodon accepts a bare server or web origin, forces HTTPS and rejects ambiguous input', () => {
  const { mastodon } = createShareLinks({ title, url });
  assert.match(mastodon('http://mastodon.social/'), /^https:\/\/mastodon\.social\/share\?/);
  for (const value of ['', 'not a domain', 'https://', 'javascript:alert(1)', 'social.example/@artist',
    'person@social.example', 'https://good.example@other.example', 'social.example?via=evil',
    'social.example#top', 'bad..example', '-bad.example', 'social.example:65536', 'evil.example\\path']) {
    assert.equal(mastodon(value), '', value);
  }
});

test('campaign copy is separate from the subject and preserves repeated public referral values', () => {
  const publicURL = 'https://example.org/es/fund/?ref=a&ref=b&utm_content=A%2BB';
  const message = 'Help us reach 100% & share! 🖤';
  const links = createShareLinks({ title, text: message, url: publicURL });
  const body = message + ' ' + publicURL;
  assert.equal(links.sms, 'sms:?&body=' + encodeURIComponent(body));
  assert.deepEqual(Object.fromEntries(new URL(links.email).searchParams), { subject: title, body });
  assert.equal(new URL(links.x).searchParams.get('text'), message);
  for (const destination of [links.bluesky, links.threads, links.mastodon('social.example')]) {
    assert.equal(new URL(destination).searchParams.get('text'), body);
  }
});
