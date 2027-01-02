# `@dustwave/worker-core`

Runtime-neutral Worker primitives for consumer adapters. Authentication,
authorization, telemetry, provider policy, storage, and product behavior remain
consumer-owned.

## Campaign channels

Use `campaignChannel(medium)` from `@dustwave/worker-core/campaign-channel` to group recorded UTM media. Missing media map to `untagged`, and unrecognized values map to `other`. Each consumer owns its transaction eligibility, monetary units, sorting and labels.

## Date, time, and timezone behavior

The Worker timezone entry exposes runtime-supported IANA zone discovery,
labels, validation, and deterministic fallback. Unsupported values fall back
to a caller-supplied supported zone or `America/Denver`. The date/time entry
adds the exact Pool/Store local-part, date-key, day-boundary, formatting, and
daily-window mechanics. Pool retains campaign naming and Store retains its
catalog/order scheduling policy through thin adapters. Invalid date shapes
produce an invalid `Date`; formatting invalid instants propagates the runtime
`RangeError` rather than manufacturing a value.

## HTTP, request validation, and provider fetch

The Worker HTTP entry requires a valid consumer-supplied private origin before
it returns helpers. It normalizes configured origins, never accepts wildcard
as a private fallback, and preserves the characterized JSON, CORS, and baseline
security-header contract. JSON serialization and invalid `Response` status
errors propagate. Consumers retain route visibility, authentication,
authorization, CSRF, CSP, HSTS, cache, rate-limit, and deployment policy.

The request-validation entry rejects oversized declared bodies before reading,
bounds streamed bodies by encoded bytes, cancels after a limit is crossed, and
preserves explicit request error status/code fields. JSON readers accept only
objects; scalar helpers keep the independently characterized Podcast
normalization and failure semantics. The provider-fetch entry owns one timeout
and abort signal around an injected or global Fetch implementation, always
returns the raw response at headers, clears its timer, and never retries. The policy-injected CORS/JSON helper
reflects only an exact origin from the consumer's comma-separated allow-list
matches and lets consumers supply their own method, request-header, base
response, and private response policies. Podcast retains routes, schemas, CSRF
names, allowed-origin configuration, authorization, provider credentials,
retry, storage, deployment, and rollback.

## GitHub transport

The GitHub entry adds a bounded, timeout-enforced transport for
workflow dispatch, Contents API operations, directory listing, and atomic
multi-file commits. It validates repository-relative paths, branch refs,
workflow names, input counts, file sizes, and response sizes; never returns
credentials or raw network errors; and never retries or force-updates a branch.
Each GitHub request keeps its deadline through the response body.
It uses the edge-runtime-compatible manual redirect mode and rejects every 3xx
response before reading or following its location.
Consumers retain repository selection, publish mode, content schemas, paths,
messages, logging, authorization, effects, and rollback.

## Stripe transport

The Stripe entry provides one form-encoded Worker transport for the
characterized Pool, Store, and Podcast operations. It accepts injected API
version, user agent, fetch, and redacted observation policy; it never returns
the API key or request body to observers. Network failures and Stripe-directed
or status-derived retryability are classified but never retried automatically.
The observer's `success` field records the HTTP status. A successful response
with an empty or unreadable body resolves to `{}` and has no observed object ID.
Callers must validate the object and its status before acting on a payment.
Invalid object IDs fail before a request, malformed webhook timestamps fail
closed, observer failures cannot change payment behavior, and provider error
messages are whitespace-normalized and bounded. Consumers retain keys,
idempotency construction, prices, products, settlement, reconciliation,
webhook effects, retry scheduling, and deployment authority.

## Card statement names

Use `@dustwave/worker-core/card-statement` for optional Stripe card names.
The consumer selects the Stripe account, names each charge and saves the final
request parameters before the first attempt. The transport adds nothing on its own.

```js
// In an authorized editor request, using the same key and API version as checkout
const prefix = await readCardPrefix(secret, { stripeVersion });
const rules = cardStatementSettings(prefix, brand);
const override = normalizeCardSuffix(input, rules.maxLength);

// On a new charge, using published settings
const suffix = publishedName || suggestCardName(title, rules.fallback);
const params = { ...payment, ...cardStatementFields(suffix) };
```

A store with a fixed name can use `cardStatementFields(publishedName)` alone.
A blank name then leaves the account default intact. For title-based names,
`suggestCardName` folds accents, keeps letters and digits, adds the short brand
if it fits, and uses the fallback for titles without letters. The default
limit of 10 works with any prefix. Build the fallback at charge time with
`cardStatementSettings('', brand).fallback`. Charges need no account request.

[Stripe](https://docs.stripe.com/get-started/account/statement-descriptors)
allows 22 characters including the prefix and `* `. The optional editor read
returns only the shortened prefix or the first ten characters of the static
descriptor. A missing key, denied request, invalid response or timeout (1.5 s)
returns an empty prefix and the editor uses 10 characters. Nothing is cached.
`normalizeCardSuffix` returns uppercase text, an empty string to clear or
`null` for invalid input. Reject invalid edits on the server before publication.
`cardStatementFields` omits empty or malformed names. Attach the resulting
fields to a PaymentIntent or payment-mode Checkout's `payment_intent_data`.
Leave setup requests unchanged. Reuse saved parameters on retries.

## Resend webhook mechanics

The Resend entry verifies bounded Svix webhook IDs, integer timestamps,
multiple `v1` signatures, and the exact raw request body with a five-minute
default tolerance. It classifies network, conflict, rate-limit, and server
failures plus bounded numeric or HTTP-date `Retry-After` guidance, but never
performs a retry or parses a provider event. Consumers retain API transport,
templates, recipients, consent, idempotency construction, outboxes,
suppression, webhook effects, scheduling, credentials, and deployment.

## Session security

The session-security entry signs and verifies bounded expiring JSON claims,
serializes the characterized secure session-cookie shape, and evaluates
same-origin request evidence. Verification requires one exact two-part token,
a valid integer expiry, and any consumer-declared claims. Cookie names, paths,
values, and policy are validated; `SameSite=None` requires `Secure`. The
same-origin primitive fails unconfigured policy closed by default, while Pool
and Store may explicitly preserve their existing local-development allowance.
Consumers retain secret selection, nonce and session storage, TTL selection,
roles, scopes, CSRF tokens and header names, routes, authorization, login email,
credentials, rate limiting, deployment, and rollback.

## Scoped logging

The Worker logger entry creates a consumer-named scoped-console factory with
per-owner policy caching, child scopes, severity filtering, and bounded
structured `Error` output. It writes only to an injected console-compatible
target and sends no telemetry. Consumers retain environment/config parsing,
observability destinations, redaction policy for ordinary objects, and whether
logging is enabled.

## Additional entries

- [Crypto](src/crypto.js): byte/string SHA-256 checksums, HMAC, tokens,
  `timingSafeEqual`, email, and cookie helpers.
- [Turnstile](src/turnstile.js): verification with consumer-injected secret,
  required-challenge, bypass, and action policy. Passing `expectedHostname` to
  `verifyTurnstile` always requires a secret and an action, including locally.
  The provider must return true and both exact claims. Use a configured host
  without a port. Missing configuration or an unavailable provider returns
  503. Strict requests reject redirects and bound the response to 16 KiB and
  eight seconds. Failed claims return 400. Callers omitting this option keep
  the existing optional verification and action behavior.
- [Outbox](src/outbox.d.ts): canonical payload/job IDs, bounded records,
  queue state, terminal/due/expiry/lease classification, injected retry policy,
  redacted failure evidence, and Resend event mechanics. It performs no
  storage operation, send, or retry scheduling.

`outboxProviderAttemptStart(job, now)` returns the timestamp to persist before
the first possible send. Recheck immediately before each provider call. At
23 hours from that timestamp it throws `OutboxRetryWindowClosed`, including
when an old processing lease is recovered. Rendering alone does not start
the clock. A previously attempted job with unverifiable timing stops for review.
- [Podcast benefits](src/podcast-benefits.js): shared benefit-code mechanics;
  entitlement and redemption policy remain consumer-owned.

Failure behavior is entry-specific; the linked implementations, declarations,
and tests define validation errors and structured result shapes.

## Upstream response bodies and text comparison

`response-body` exports `readBoundedBytes`, `readBoundedText` and
`readBoundedJson`. They share the internal read loop with request validation while
preserving the newsletter response contract. Consumers supply a finite
non-negative byte budget. Any finite declared length above it, including a
fractional length, cancels the body before reading; a cancellation failure at
that point propagates. Stream overflow throws `Response exceeded N byte cap`.
Once a reader is acquired it is cancelled on completion/error; cleanup failures
are ignored to preserve the read/overflow result. The response reader retains
the reader lock as the donor did. Null bodies return empty bytes. Text uses the
default UTF-8 decoder; JSON parsing is unvalidated and syntax failures propagate.
Incoming request validation retains its own validated budget, stable 413 error
and lock-release behavior.

`crypto/timingSafeEqualText` hashes both texts before comparing their fixed-length
digests and returns a Promise. Two empty texts match. The existing synchronous
`timingSafeEqual` still rejects empty tokens. These are separate contracts; do not
replace one with the other implicitly. JavaScript does not guarantee constant-time
execution. Use `sha256Hex` for text coercion and `sha256BytesHex` for binary data.

## Reference

See the [public exports](package.json), [source contracts](src/), and
[behavior tests](test/). Follow the shared
[consumer adoption guide](../../docs/consumer-adoption.md) when updating a pin.

## Transactional notice layout

`renderSignInEmail(brand, { heading, href, label, note, language })` returns
`{ text, html }` with one direct link in each part. Use a fixed project origin,
a readable accent against the surface and a note explaining expiration. The app
owns authentication, localization, subject, sender and delivery. The same theme
and destination validation as other notices apply.

`renderNoticeHtml(brand, { heading, blocks, language })` from
`@dustwave/worker-core/email-notice` returns a fluid, inline-styled HTML document.
Supply a name and six-digit hex colors for the canvas, surface, ink and accent.
An HTTPS logo and a serif or italic display treatment are optional. Choose
contrasting colors in the consumer. Language defaults to English.

Blocks are paragraphs (strings), fields (`{ label, value }`) or explicit
actions (`{ label, href }`). All text is escaped. Use trusted product URLs
only for actions. Invalid colors, language tags, credentials and non-HTTPS
links throw TypeError. Loopback HTTP action links support local previews.
The renderer does no I/O. Build the text alternative from the same approved
fields. Prepare both parts once before queueing.

## Email delivery defaults

`automaticEmailHeaders(headers)` preserves existing headers and adds `Auto-Submitted: auto-generated` when absent. `prepareResendEmail(payload, { replyTo })` also supplies a missing reply address. Existing explicit reply addresses and unsubscribe controls take precedence. Content, sender, recipients and attachments are preserved; invalid multiline header values fail closed. Apply these helpers before an outbox payload is frozen, never to an already attempted message. They do not send, suppress, retry, generate text, or decide marketing consent.

## Notion request boundary

`notion` exports `notionRequest<T>` and `NotionResponseError`. Supply an API-relative
path, token, explicit API version and optional request init. One request is sent
to the fixed Notion `/v1/` origin; redirects are returned as HTTP errors and never
followed. Credentials and the JSON content type are owned by the helper. Timeout
(default 30 seconds) remains active through streamed response consumption; the
response cap defaults to 2,000,000 bytes. An optional caller signal is combined
with the deadline. Empty successful bodies yield `{}`; invalid JSON, network
errors, cancellation and over-limit bodies throw without retry.

HTTP errors carry only status and Retry-After by default. An optional
`errorMessage({ status, text })` callback preserves a consumer's existing error
presentation; treat its bounded provider text as untrusted and keep private
details out of logs. The helper neither infers retry safety nor replays a
request, especially a write with an uncertain outcome. Consumers own method,
body, source IDs, schema, retries, deduplication and reconciliation.

This uses the existing bounded response reader and Web Platform abort signals.
`provider-fetch`'s existing headers-only timeout cannot bound response streaming,
so it is not used as a replacement for the full-response deadline here.

## Optional platform tips

`calculatePlatformTip(subtotalCents, percent)` from `@dustwave/worker-core/platform-tip` returns the tip in cents, rounding a half cent up. It accepts a nonnegative safe integer subtotal and an integer percentage from 0 to 100. Invalid inputs throw a `RangeError`. Consumers choose the default, maximum and destination and verify the charged amount against their order.

The optional `calendar-date` entry accepts Gregorian YYYY-MM-DD strings from years 0001 through 9999. `addCalendarMonths` clamps to the target month's last day. `calendarDifference(start, end)` counts whole clamped months from the start date, splits those into years and months, and returns the remaining civil days. Reversed intervals, invalid dates and out-of-range shifts throw. Arithmetic uses civil dates independently of timezones or scheduling policy.

The `color-contrast` entry provides `firstReadableTextColor(background, foregrounds)`. It accepts opaque three- or six-digit hex colors and returns the first foreground with at least 4.5:1 contrast. An invalid background or a palette with no qualifying foreground yields null. The caller chooses the palette and fallback.

The `crypto` entry provides standard padded `base64Encode(bytes)` and unpadded `base64urlEncode(bytes)`. Both accept an ArrayBuffer or a Uint8Array view and use native encoding when available.

## iCalendar

`./icalendar` exports `escapeIcsText(value)` for TEXT properties and `foldIcsLine(line)` for a single complete property line. Escaping treats LF, CRLF and bare CR as text newlines. Folding counts UTF-8 octets, including the continuation space, and preserves code points. Pass an unfolded line without a terminator. The caller joins lines with CRLF and chooses the event fields, timestamps and method.

`classifyLocalTime(date, time, timeZone)` from `./date-time` resolves a YYYY-MM-DD and a 24-hour HH:mm in a supported Platform zone. A unique result carries its UTC ISO string. A repeated local minute returns both UTC ISO strings as `earlier` and `later`. Invalid fields, unknown zones and times that do not round-trip through the existing zone conversion return `missing`. Consumers own date ranges, error messages and scheduling policy.

### Browser-bound sessions

Use `readSessionCookie(header, name)` from `session-security` with `createSessionCookie`. Missing cookies return undefined. Duplicates and invalid encodings return null and should be rejected.

The standalone `browser-proof` entry uses Web Crypto. Persist the result of `createBrowserKey()` with structured cloning in the browser. Enroll only its public key after independent authentication and `validBrowserKey` validation. Sign a fresh server `randomToken(32)` using `signBrowserChallenge(privateKey, challenge)`. Generation and signing reject on failure. Validation and `verifyBrowserProof(publicKey, challenge, signature)` return false on failure.

The application must bind each challenge to the session and operation, enforce a short expiry and consume it atomically once. Never permit a cookie alone to replace a key or bypass verification. Require fresh authentication after key loss. This protects against cookie copying. Same-origin script compromise or control of the original browser can still use the key.

## Independent passkey sessions

Use this for a web app with an existing trusted identity check. A valid outer
identity alone leaves the app locked. Signing out revokes the current browser's
app session. The module has no identity-provider logout URL. Keep a separate,
explicitly confirmed all-app action in the product if needed.

Each app should have a dedicated HTTPS hostname, unique `__Host-` cookie name,
browser scope and isolated store. The WebAuthn relying party is the exact
configured hostname. A path on a shared origin is not an isolation boundary.
Use a stable opaque SHA-256 hex owner ID, scoped to the app. Preserve the
original ID when adopting existing credentials. Verify identity, membership
and authorization on every request before constructing a session. Do not
trust a browser-supplied account ID, RP ID, origin or database prefix.

### Worker setup

Use the consumer's pinned [SimpleWebAuthn server](https://simplewebauthn.dev/docs/packages/server)
and browser packages. These optional entries accept the library functions by
injection. The package adds no dependency to other Workers. Example for a
fictional project using D1 and a previously authenticated user:

```js
import * as webauthn from '@simplewebauthn/server';
import { createPasskeySession } from '@dustwave/worker-core/passkey-session';
import { createD1PasskeyStore } from '@dustwave/worker-core/passkey-d1';

function sessionFor(env, verifiedUser) {
  return createPasskeySession({
    origin: 'https://studio.example', rpName: 'Studio',
    ownerHash: verifiedUser.appUserHash, userName: verifiedUser.displayName,
    cookieName: '__Host-studio', sessionSeconds: 43200,
    store: createD1PasskeyStore(env.DB, 'studio'), webauthn
  });
}
```

1. Generate a reviewed migration once using `passkeySchema('studio')` from
   `passkey-d1`. Keep the SQL, database, foreign keys and backups in the
   application. The module never runs migrations. A different store can implement
   [PasskeyStore](src/passkey-session.d.ts). Consume challenges atomically, check
   expiry on the server, compare and update counters, and revoke sessions on key deletion.
2. Mount only the following operations under an app-owned path. Pass the original
   Web Request and the listed action to `sessionFor(env, user).handle(request, action)`.
   Return its Response intact, preserving separate Set-Cookie headers.
   Apply no-store, rate limits, body limits, same-origin and CSRF checks at the app boundary.
   Keep session endpoints outside the passkey lock and behind the identity check.
3. On every private API, file or server-rendered page, require a non-null
   `await sessionFor(env, user).expiry(request)` after verifying the identity.
   A missing, ambiguous, stale or revoked session cannot open the app. Storage or
   configuration failures must keep it closed. Return a generic error. Never
   log request bodies, cookie values, approval codes, SQL bindings or credentials.

| HTTP request relative to the session mount | Action | Result |
| --- | --- | --- |
| GET / | `status` | setup, pending, approved, locked, or open with Unix expiry in seconds |
| POST /pair | `pair` | Pending browser code valid for 15 minutes |
| POST /register/options | `register/options` | Consume one approved enrollment |
| POST /login/options | `login/options` | Begin authentication with this owner's registered keys |
| POST /register/finish or /login/finish | `register/finish` or `login/finish` | Verify one response and rotate the app session, returning 204 |
| POST /logout | `logout` | Remove the current session and pending proof, clear both cookies and return 204 |

Writes require the configured Origin. HTTP localhost is for local tests.
Challenges expire after three minutes and are consumed before verification.
Verification requires user verification and binds the challenge, exact origin and
RP ID. New credentials require a resident key. Sessions use Secure, HttpOnly,
SameSite=Strict cookies for up to one day. Only digests of bearer values are
stored. Denied operations return 403. Configuration, provider or storage errors
can throw. Never fall back to the outer session.

### Approval and recovery

Keep the approval channel separate from the signed-in browser. After verifying
the person and displayed code independently, an authorized operator can execute
`passkeyApprovalSql('studio', code, verifiedUser.appUserHash)` from `passkey-d1`
against that app's D1 and require exactly one changed row. Omit the owner hash
only for a dedicated single-owner store. Expired or ambiguous codes grant
nothing. No public route approves keys. Keep a backup passkey. Removing an
owner's credential cascades to its sessions. Revoke pending approvals and
recheck permissions during recovery.

### Browser setup

```js
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { createPasskeyClient } from '@dustwave/worker-core/passkey-browser';

const client = createPasskeyClient({
  scope: 'studio',
  webauthn: { startAuthentication, startRegistration },
  request: (path, body) => appJson('/session' + path, body)
});
const stop = client.watch(lockAndClearPrivateData);
```

The app supplies a same-origin JSON transport. Use GET with no body for status
and POST with the supplied JSON for other calls. Include your CSRF header,
reject redirects and non-success responses and accept 204 without JSON.
Check `client.status()` on mount. Call `await client.authorize('pair')`, then
check status to display the pending code. Recheck for approval before offering
`authorize('register')`. Use `authorize('login')` on a user gesture for an
existing key. Always check status again before showing private data.

While open, use `client.watchOpen(expires, lockAndClearPrivateData, checkStatus)`
to lock at expiry and recheck on resume. Both watchers return cleanup functions.
On logout, lock the view and clear private state before awaiting
`client.logout()`. Reject stale UI updates and keep the view locked on failure.
Allow retry. Only after successful local logout may a separately requested
global sign-out redirect to the trusted provider. Browser signals contain no
session credential. They supplement server checks.

## Passwordless admin entry

The `passwordless` entry expects an HTTPS origin, a `__Host-` cookie and application-owned timeouts, an async grant check and storage. Store keys are SHA-256 digests. Store `remove` must atomically return and delete one row. Recheck grants on each request. The application owns rate limiting, Turnstile verification, email transport, cleanup and database migrations. Configure an exact origin for the public login form. Challenge errors fail closed. The link request always returns the same accepted response for unknown and enrolled addresses. A failed send invalidates the link. No transport retry occurs. Exchange rejects expired or consumed links. Authorize every directory operation first. Only configured owners can list or modify accounts. Revoke current links and sessions when removing a grant.

`siteAdmin` connects these helpers to the Admin Shell paths and returns `authorize` and `handle`. Inject a grant lookup, owner list, atomic store, directory operations, rate limit, proof verification and email delivery. Keep the application’s route and role checks in its own Worker.

### Separate static admin client

Use `siteAdmin` with `transport: 'bearer'` only for a static dashboard at
a known HTTPS `site` calling a separate HTTPS API `origin`. Wrap only its API
routes in `serveStaticAdmin(request, {site, origin}, handler)`. Preflight
never runs the handler. Missing or foreign origins fail closed. Keep public
forms, publication jobs and webhook authorization outside the wrapper.

The exchange returns a session token and CSRF token to that site. Only a
bearer header authenticates later requests. Mutations still require CSRF.
Tab sessions use a separate hash namespace, the same server-side expiration
and current grants. The default cookie transport does not accept tab tokens.
