# Site Shell

Dependency-free classic browser primitives shared by Dust Wave products. The
optional share bar has a structural stylesheet. Consumers own templates, routing,
content, localization, application state, or deployment.

## Browser entries

- `a11y-live-browser` no-ops without its consumer-rendered region, consumes each
  `data-live-announce` value once, and clears unchanged text after one second.
- `header-nav-browser` preserves query and fragment state across language links,
  removes `admin_login` only on an exact localized or unlocalized admin route,
  and manages the characterized accessible mobile-menu behavior. Missing
  navigation controls are no-ops.
- `share-bar-browser` mounts the [responsive share bar](#responsive-share-bar) or enhances existing links.
- `share-links-browser` builds [social and email share links](#share-links) without making requests.
- `shipping-option-utils-browser` exposes neutral
  `window.DustWaveShippingOptionUtils` quote-display mechanics.
- `deferred-stylesheets-browser` activates only links marked with
  `data-deferred-stylesheet="true"`.
- `form-control-identity-browser` assigns IDs only to controls without an ID or
  name. The consumer script element supplies a bounded ID prefix and ordered
  dataset keys.
- `cart-icon-browser` renders the consumer-labelled header summary from an
  injected provider global and bounded cache/event names.

## Failure semantics and ownership

Missing optional DOM nodes are no-ops. Control ID prefixes, prioritized dataset
keys, cache keys, provider globals, and event names reject unsafe shapes and
fall back to generic values. Form-control and cart-summary policy is read from
the consumer-rendered script element.

The cart icon receives all visible labels from consumer markup. The shared
scripts do not discover credentials, fetch data, calculate checkout totals,
pricing, tax, or shipping, migrate storage, or mutate provider state beyond
the characterized cart-open request.

Consumers retain markup, labels, localization, script placement, cart/provider
behavior, currency policy, form schemas, routes, breakpoints, styling,
accessibility review, Content Security Policy, and rollout.

## Reference

See the [public exports](package.json), [browser sources](src/),
[behavior tests](test/), and [consumer adoption guide](../../docs/consumer-adoption.md).

## First-frame video posters

`video-first-frame-poster-browser` handles lazy observation (600px margin), a
1.5-second fallback when observers are unavailable, same-origin preview loading,
JPEG canvas capture (maximum width 1280px, quality 0.86), and five-second cleanup.
An explicit poster or ready/pending marker prevents another capture. Media errors,
canvas failures and timeouts clear pending state so a later `init(root)` can retry.
No error is shown to the viewer. The original video and its playback are untouched.

```html
<script src="/shared/dust-wave-platform/packages/site-shell/src/video-first-frame-poster-browser.js"
  data-dustwave-video-posters="true"
  data-poster-global="ExampleVideoPosters"
  data-poster-cache-key="example_first_frame_poster"
  data-poster-url-base="page" defer></script>
```

Mark videos with `data-first-frame-poster`. Call `window.ExampleVideoPosters.init(root)`
after inserting additional markup. The default global is `DustWaveVideoPosters`
and default cache query key is `dustwave_first_frame_poster`; unsafe names fall back.
Load the entry once per document. The `page` URL policy resolves against the page
and requires its origin. Explicit `document-base` resolves against `document.baseURI`
and permits its origin when the page has an opaque origin, as used by sandboxed
previews. Consumers own that preview/base policy, media URLs, CSP and script placement.

The source is `currentSrc` or the first source element. A missing source follows
URL resolution (it may request the page and then fail as media). Cleanup retains
the donors' event behavior; it does not promise cancellation of already queued
media events or a cache of posters across page loads. Generated posters remain
in the page only; this entry uploads nothing and provides no media storage.

## Script loading

`script-loader-browser` exposes `DustWaveScriptLoader.createScriptLoader`. Each
loader shares one pending promise and joins its consumer-marked existing tag.
Consumers supply URL, selector, marker, SDK lookup and error copy. A load error,
missing SDK or insertion error removes the failed tag and permits a fresh retry.
Successful SDKs are reused. No timeout, payment policy or network bypass is added.

## Checkout helpers

`checkout-utils-browser` exposes `DustWaveCheckoutUtils`; `checkout-utils` exports the same implementation for Workers and tests. Email validation requires a dotted domain and at most 254 characters; callers trim input. US ZIP readiness accepts ZIP5 or ZIP+4. Other countries require nonempty postal text and retain consumer validation.

Debounced actions recheck readiness before calling the consumer; they do not retry errors. Latest-check generations discard superseded responses, including A/B/A edits; unavailable lookup results are empty, and canonical submission must still validate. Payment reveal scrolls only the supplied container once per reset and never focuses a field. Consumers reset on navigation and guard readiness callbacks against stale mounts.

These helpers own no Stripe SDK, checkout endpoint, prices, confirmation, cancellation, storage, markup, labels or payment lifecycle. Store takes payment; Pool saves a card for later campaign settlement. Both retain independent adapters and browser acceptance tests.

Checkout helpers own no Stripe SDK calls, markup, timers after disposal, storage,
pricing, endpoints or retry policy. Consumers must clear the debounced action
and reset the latest lookup on navigation; validate canonical requests in the
Worker. Store and Pool retain independent payment adapters and confirmation tests.

### Early SDK initialization

`DustWaveScriptLoader.createInstanceLoader({ load, create })` returns
`prepare(key, options = {})`. It shares the loading/initialization promise for an
exact key and JSON-serialized options, including simultaneous warmup and mount
calls. Consumers provide stable JSON option shapes, the script loader, and the
SDK factory. A load/factory rejection evicts only that entry so a foreground
attempt can retry. Successful instances last for the page lifetime.

Consumers choose when to start (cart/checkout intent), SDK version, public key and
locale. This helper never creates a payment session, mounts fields, reads customer
details, or confirms payment. Pool's deferred Checkout SDK warmup and Store's
PaymentIntent preparation remain consumer policy. Pair the helper with the
existing script loader so a failed script tag is also removed before retry.

The cart icon initializes its empty summary before cache/provider readiness and
includes the visible total in its accessible name. Empty-label translations may
use `%{total}`; when omitted, the displayed total is appended without changing
the consumer-owned wording.

## Share links

Load `share-links-browser` as a classic script. Pass an explicit public URL and
a plain text title. The helper preserves supplied query parameters and fragments.
Remove private state before calling it.

```js
const links = DustWaveShareLinks.createShareLinks({ title, url: publicURL });
blueskyAnchor.href = links.bluesky;
const mastodonURL = links.mastodon(serverInput.value);
```

The result includes `bluesky`, `x`, `threads`, `linkedin`, `facebook`, `reddit`
and `email` destinations. A relative URL, credentials or a non-HTTP(S) scheme
throws a TypeError. Line breaks in titles become spaces. The Mastodon function
accepts a dotted ASCII host with an optional port, scheme and trailing slash.
It returns an HTTPS link or an empty string for invalid input. It never looks
up the server. Optional `text` supplies a distinct social message, SMS and email body.
The title remains the email subject. Use `rel="noopener noreferrer"` for new tabs.

## Responsive share bar

Load `share-bar.css`, `share-links-browser.js` and then `share-bar-browser.js`.
The two scripts also work as side-effect module imports. Pass a dedicated host
and a trusted same-origin icon sprite. Select a public URL in the consumer.
Never pass arbitrary location data, private links or credentials.

```js
DustWaveShareBar.mount(host, {title, url}, {
  icons: '/assets/share-icons.svg',
  labels: {share: 'Compartir', shareOn: 'Compartir en %{network}'}
});
```

Translate share, shareOn, shareByEmail, copyLink, copied, manual, instanceLabel,
invalidInstance, cancel and optional instanceHelp. Set colors and typography
locally. The host width governs wrapping. The bar reuses fallback anchors
marked `data-network`. The dedicated host contents are replaced on mount.
For a custom subset, keep the server-rendered anchors inside `.dw-share-bar`
and call `DustWaveShareBar.enhanceLinks(bar, data)`. The optional third argument
names a different destination attribute. Missing link code leaves existing
anchors untouched in this mode.

For an existing share dialog, pass `inline: true` to use an inline server form
and manual-copy field. Remount when filters change. `onShared` runs on native
success only. Cancellation does nothing. Other failures try copying, then manual
selection. A standalone control can call `DustWaveShareBar.share(data, onCopy)`.
No server is saved unless a localStorage key is provided in `rememberServer`.
The bar makes no requests to social networks.

The sprite repackages Font Awesome Free 6.5.2 icons by [Fonticons](https://fontawesome.com/)
as symbols under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Keep that attribution when copying or optimizing the SVG.

### Compact sharing and previews

Pass `compact: true` to `DustWaveShareBar.mount` for a single button opening a
keyboard-accessible dialog. Supply a localized `labels.close` and set
`--share-ink` and `--share-surface` to the host colors. Optional lowercase
`destinations` filters the standard network list, including Mastodon and email.
Copy remains available. `copyLink(url, copied, manual)` calls the second
callback on clipboard success and the third with the URL on failure.

On the server, import `socialPreview` from `@dustwave/site-shell/social-preview`
and pass a public `url`, `title`, `description` and absolute `image`. Optional
`imageAlt`, `width` and `height` describe the actual image. The helper escapes
Open Graph and X tags and rejects malformed or credential-bearing URLs. Callers
must check publication and choose the public fields before invoking it.

### Image sharing

Pass `image: { brand, background, ink }` for a local Instagram image dialog.
It reads the published Open Graph image on demand or accepts an explicit
public `src`. The selected Story or Post can be downloaded, or handed off as
a file when supported. An unavailable image falls back to title artwork.
The browser chooses the receiving app. Copy uses the original supplied URL.
The image dialog uses the site's existing type and palette. Set
`--share-display`, `--share-weight`, `--share-case`, `--share-radius`,
`--share-corner`, `--share-action` and `--share-on-action` on the host as needed.
Use `image.layout` for a full-bleed still with a lower caption (`bleed`),
a centered composition (`center`) or a complete portrait (`cover`). Omit it
for an uncropped landscape with a left-aligned title. Optional `mark` is a
public logo URL and `accent` is a literal canvas color. Static hosts accept
`data-layout`, `data-mark` and `data-accent`. Supply `image.storySrc` for an
existing 1080 × 1920 Story, or `image.title` for a shorter public caption.
For custom links append `imageButton(host, data, image, labels)` to the row.
An explicit destinations list now sets order and must include `instagram`
to show this button. For a single public page with a trusted canonical,
use a hidden host with `data-dw-share="/assets/share-icons.svg"`, `data-brand`,
`data-background`, `data-ink` and optional space-separated `data-destinations`.
Load both scripts deferred. English and Spanish follow the document language.

For static builds with Sharp installed, run
`node shared/dust-wave-platform/packages/site-shell/bin/preview-assets.mjs _site data-dw-share '#161616'`
after building. Supply a unique public HTML marker, a background and optionally
an absolute fallback image URL. Sources must already be in the output folder.
This produces content-addressed JPEGs and updates only social image metadata.
Missing files, missing pages or invalid images fail the build. Dynamic sites can
use `createPreview(sharp, source, background)` or `validatePreview(sharp, bytes)`
from `@dustwave/site-shell/preview-assets`.
