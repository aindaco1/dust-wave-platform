# `@dustwave/admin-shell`

`@dustwave/admin-shell` is intentionally unstyled. Each product retains its
templates, visual system, localization, roles, routes, and state. Its editor
codec is derived from the Pool behavior that preserves emphasis boundary spaces
and sanitizes rich pasted content. The codec was introduced for Podcast;
Pool and Store retain their domain-specific URL and dashboard adapters.

The package also exposes a [passwordless session coordinator](src/passwordless-session.js)
and [confirmation-dialog controls](src/confirmation-dialog.js) for consumer UI adapters.

## Derived fields

`bindDerivedField(input, output, { derive, original })` writes a text preview
immediately and on each input. Pass a nonempty saved identifier as `original`
to keep it fixed. Call the returned function to detach the listener.
The product supplies a synchronous formatter, handles empty or invalid values,
and checks uniqueness before saving. Formatter errors propagate to the caller
or browser event handler. The helper never changes the source or saves data.

## Card statement field

Load `worker-core/card-statement-browser` and then `admin-shell/card-statement-browser`
as classic scripts. Neither makes a request. Call
`DustWaveCardStatementField.mount(parent, input, rules, { t })` with a labeled
text input with a unique ID and the authorized Worker's `cardStatementSettings`
result. The helper appends the input, a polite text preview and a count.
For a title-derived default, pass `title` alongside `t` and dispatch a
`statement-title` CustomEvent with the edited title in `detail` on that input.
An explicit name survives title changes. The optional translator receives
a key and English fallback. Keep the `%{used}` and `%{max}` placeholders.
Use the optional `dustwave-card-statement` Sass mixin with the consumer's
font size and error color. Check validity before saving and repeat validation
in the Worker. The control owns no settings storage or authorization.

## Field help

Load `@dustwave/admin-shell/field-help-browser` before the dashboard. Mount once per
document. The returned function creates a span containing a button and tooltip.
Place it next to the field label so pressing the button never activates the field.

```js
const { mount, describe, describeGroup } = DustWaveAdminShellFieldHelp;
const createHelp = mount(document);
const help = createHelp({ label: localizedButtonName, text: explanation, control: input });
if (help) {
  label.after(help);
  describe(picker, help.dataset.adminHelpId);
}
```

Blank help returns `null`. Text is inserted literally. Supply a unique `id` only
for an existing external reference. `describe` appends one ID without replacing
validation messages. `describeGroup(container, id, label)` also describes the
current inputs, selects, textareas and textboxes and names an unlabeled group.

Default classes are `admin-settings__help`, `admin-settings__help-button`,
`admin-settings__help-icon` and `admin-settings__help-tooltip`. Use `className`
on creation for an extra wrapper class. Static buttons with the same class
and a single `aria-describedby` pointing to a tooltip work too. Missing targets
are ignored. Style the open tooltip with `.is-visible` and respect `hidden`
on dismissal. The controller handles hover, focus, tap, Escape and repositioning.

For detached tooltips pass `{ portal: document.body, buttonClass, tooltipClass,
iconClass }` to `mount`. The factory then returns the button alone. Give the
tooltip fixed positioning and viewport-constrained dimensions in the site CSS.
Mounting again returns the original factory and keeps its options.

## Multi-item input

Load `@dustwave/admin-shell/multi-item-input-browser` before the dashboard script. Call
`DustWaveAdminShellMultiItem.create(document, { id, label, values, removeLabel })` to
get a container with a labeled input and remove buttons. Supply initial values as
an array and a localized `removeLabel(value)` function. Optional `key(value)` sets
the deduplication rule, which defaults to case-sensitive matching.

Enter, a comma, paste with commas or blur commits items. Backspace on an empty
input removes the last item. Read `values()` for an array including pending text,
call `toggle(value)` for a single suggested item or `clear()` to reset. Listen for
bubbling `input` events. Empty items and repeated keys are ignored. Text is
trimmed and whitespace collapsed. The caller owns validation, limits, styling
and persistence.

## Appearance

Serve `@dustwave/admin-shell/appearance-browser` as a classic script in the head, after the base stylesheet and the dark overrides. Use a storage key unique to the product or workspace.

```html
<link rel="stylesheet" href="/base.css">
<link rel="stylesheet" href="/dark.css" media="(prefers-color-scheme: dark)" data-appearance-dark>
<script src="/appearance.js" data-appearance-key="my-product.appearance"></script>
```

Supply a labeled native `select[data-appearance-select]` with values `system`, `light` and `dark`. The script sets `html[data-appearance]` to the choice. Hide the selector until `html[data-appearance-ready]` is present so it appears with its saved value and an active change handler. System follows the stylesheet’s original media query and clears the saved override. Changes follow the user across same-origin tabs sharing the key. If browser storage is unavailable, the selection works for the current page. With scripting disabled the stylesheet follows the device setting.

For a single switch, load `@dustwave/admin-shell/appearance.css` after your button styles and replace the select with a button. Keep its accessible name stable and translate it locally.

```html
<button type="button" data-appearance-toggle aria-label="Dark mode" aria-pressed="false"></button>
```

The switch follows the device until pressed. Choosing the opposite of the device saves an override. Choosing the device’s current scheme removes that override and follows future device changes. A device change alone preserves a saved override. The 44px button inherits its color, rotates only when motion is allowed, and stays hidden without script support.

For pages using root selectors instead of a separate dark stylesheet, set `data-appearance-theme` on the script. It sets `html[data-theme]` to the resolved scheme and `html[data-appearance]` to the preference. Mark an optional theme-color meta tag with `data-appearance-color` to follow the root background. When replacing the header dynamically, initialize the new button’s aria-pressed from the current theme. Click handling is delegated.

## Tabs and Turnstile

The shared responsive-tab control mirrors the accessible tab controller into
a labeled native select without owning consumer breakpoints, labels, or CSS. Its
`tabs-browser` entry is a namespaced, dependency-free classic-script bridge for
Pool and Store; the module entry uses that same implementation, so dynamic tab
visibility and option rebuilding stay behavior-equivalent without a second
runtime copy. The Turnstile browser entry follows the same bridge pattern and
owns only the provider-documented responsive size choice: a consumer with at
least 300 CSS pixels uses the flexible widget, while a narrower or unmeasurable
container fails small to the compact widget. Consumers still own script
loading, site keys, actions, callbacks, tokens, server-side validation, and
visual styling.

## Marketing assets

The shared marketing asset module owns only normalization, canonical tagged-URL
assembly, QR matrix rendering, bounded escaped social-card SVG composition, and the
byte-derived MIT QR engine. Consumers supply trusted product text and an
already-bounded image data URL, then choose their own rasterizer, storage, and
publication policy; email audiences, attribution storage, and send authority
remain consumer-owned.

## Workflow progress

The workflow-progress entry defaults to ordered progress navigation with
`aria-current="step"`. `selectionMode: "tabs"` opts into a horizontal,
automatically activated ARIA tablist: Left and Right wrap across enabled tabs,
while Home and End select the first and last enabled tabs. Consumers may supply
each step's `controls` ID and remain responsible for the corresponding tabpanel,
visibility, and focus policy. Disabled tabs are skipped and cannot be selected;
`setActive` returns `false` for a missing ID or a disabled tab, an invalid root
throws `TypeError`, and consumer callback failures propagate to the caller.

## API client

The API client preserves credentialed admin requests as its default. A
consumer that calls an explicitly public cross-origin API may inject
`credentials: "omit"` at construction; invalid Fetch credential policies fail
before any request. The consumer still owns CORS, authentication, CSRF,
Turnstile, route, and response-schema policy.

## Unsaved changes

The unsaved-change module is the characterized lifecycle overlap between Pool,
Store, and Podcast. Its module and dependency-free classic-script entries block
browser exit only while a consumer callback reports dirty state and expose an
injected confirmation boundary for in-app transitions. Adapter failures fail
closed. Consumers still own editor baselines, localized messages, discard side
effects, and which transitions require confirmation.

## Dirty controls

The dirty-controls module is the exact button-state overlap characterized in
Pool and Store and used by Podcast review drafts. Its module and
dependency-free classic-script entries apply the `is-dirty` class,
`data-dirty-state`, consumer-provided clean/dirty text, and the established
disable-when-clean behavior. Consumers still own how changes are detected,
localized labels, force-disabled policy, and the focus-ring styling.

## Credentialed downloads

The credentialed-download module is the characterized overlap between Pool,
Store, and Podcast accountant/report exports. It always uses credentialed GET,
accepts only caller-allowlisted content types, bounds declared and streamed
bytes, retains only bounded structured JSON errors, rejects path-shaped
filenames, and revokes its temporary object URL. Consumers still own the API
origin, session cookie, authorization, response schema, export columns,
fallback filename, UI messages, and audit policy.

## Turnstile

Spread `turnstileOptions(host)` from `./turnstile` into the render options, or use
`DustWaveAdminShellTurnstile.options(host)` in a classic script. Verification runs
on render. Cloudflare shows a challenge only when a person must interact.
Use a host with `width: min(100%, 300px)`, `min-width: 0` and no reserved height.
Measure it after it becomes visible. Below 300 CSS pixels the widget uses
Cloudflare’s native compact layout. Keep the iframe intact and keyboard accessible.
For resizable forms, remount only if the size changes and discard the old token.
Verification, expiry, retry and submission policy remain with each consumer.
The original size-only API is unchanged.

## Reference

The `api-client`, `tabs`, `dirty-controls`, `unsaved-changes` and `turnstile`
entries publish TypeScript declarations alongside their existing JavaScript.
Consumers can remove ambient module copies for these entries. API responses
remain `unknown` until narrowed by the consumer; no schema or response shape is
implied by the declaration. The compile fixture exercises package resolution
and rejected input/response assumptions; existing runtime behavior tests remain
authoritative.

See the [public exports](package.json), [source contracts](src/), and
[behavior tests](test/). Follow the shared
[consumer adoption guide](../../docs/consumer-adoption.md) when updating a pin.


## Editor rendering, media, and feedback (0.12.0)

`editor-codec` and the classic `editor-codec-browser` entry use one implementation
(`DustWaveAdminShellEditorCodec`). Nested bold/italic spans render and round-trip
through the editor. Existing rich-text and timed-text policies remain available.
Optional `isSafeHref`, `onUnsafeHref`, `discardUnsafeLinks`, and `externalLinks`
let a Worker adapter retain its URL rules and report unsafe links without
changing the browser policy. HTML sanitization and storage remain the consumer's
responsibility; the renderer accepts only its existing inline formatting tags.

`editor-media` / `editor-media-browser` expose `DustWaveAdminShellEditorMedia`:

- `createMediaRemovalControl({ label, className, hasSelection, clearSelection, document })`
  returns a native `button` plus `refresh()`, `changed()`, `beginUpload()`, and
  `isCurrentUpload(ticket)`. The button is disabled for an empty field; a pending
  upload enables removal. Removing, changing the value, or starting another upload
  invalidates earlier tickets. Apply a result only when its ticket is current,
  then call `changed()`. On a failed upload, call `changed()` after restoring the
  consumer preview. Use `hasSelection` to include staged replacements and
  `clearSelection` to clear the reference and revoke pending previews while keeping
  captions/alt text. The callback can record undo history, rerender, restore focus,
  and announce the result. No storage, upload endpoint, asset deletion, translation,
  CSS, or product content is owned by the control. Missing callbacks/label throw.
  Available in Admin Shell 0.13.0 through both module and classic browser entries.
- `createImagePreviewCache()` maps canonical uploaded paths to tab-local object
  URLs. `remember(path, File)` rejects missing paths/non-images, revokes a replaced
  URL, and returns its preview record. `clear()` revokes every URL; call on logout
  or teardown. Never serialize object URLs into saved content.
- `imageThumbnail(record, options)` caches a bounded WebP data thumbnail on the
  record. The default maximum edge is 960 pixels; decode/canvas failures return
  an empty string. Invalid size options throw. Consumers inject DOM APIs in tests.
- `applyPreviewMedia(sanitizedHtml, replacements, options)` replaces mapped media
  with image thumbnails inside opaque sandbox previews. Failed or non-image local
  media receives consumer-supplied placeholder text. It does not sanitize arbitrary
  HTML or weaken an iframe's sandbox. Original server content stays unchanged.
- `isEmptyTextBlock(block, options)` recognizes only blank text placeholders with
  allowed keys. Unknown fields, raw HTML, and other content types remain subject
  to consumer validation.
- `normalizeImageAccessibility(image, options)` preserves explicit decorative
  state and returns cleaned alt text plus advisory `normalized`/`recommended`
  notices. Missing descriptions never produce a save/publish error. Consumers
  supply their text cleaner, length limit, and validation policy.

`feedback` / `feedback-browser` expose `DustWaveAdminShellFeedback`. `message`
provides English/Spanish defaults, regional locale fallback, interpolation, and
an optional translation callback. `formatIssue` recognizes common validation
reasons; callers supply localized field names and domain context. Unknown reasons
return an empty string. `createRequestError` uses the consumer's `resolveIssue`
adapter and safe localized request/status fallbacks instead of displaying raw
provider diagnostics. It retains the original response in `error.rawData`, a
localized display copy in `error.data`, and `error.status`. Do not log private
response data without the consumer's redaction policy. These helpers never send
requests, choose authorization, or change backend validation outcomes.

Pool characterizes its browser editor, Worker preview, before/after-save media
previews, validation, and responsive layout independently. Other consumers adopt
these additive entries through their own pinned upgrades.

## Async targets and draft recovery

`editor-media.captureMediaTarget` retains item/target identity before asynchronous
work. Its `index()` resolves the current position and returns -1 when detached,
removed, replaced, canceled or no longer a nested member. Consumers inject list,
attachment, membership and ticket checks and retain all domain mutation policy.

`draft-recovery` and `draft-recovery-browser` expose `recoverDraftBaseline`.
Revision and snapshot are opaque paired values. Unpublished stale edits preserve
the original pair and conflict flag; only a consumer-confirmed legacy match can
upgrade that baseline. Storage, parsing, draft content and publish authority stay
in the consumer. Pool is the initial characterized caller of this pure decision.

## Block editor

`block-editor` and `block-editor-browser` expose the same implementation. The
classic entry installs `DustWaveAdminShellBlockEditor`; load it before dashboard
code. `createBlockModel` owns the eight established block shapes, normalization,
gallery options and provider choices. `createBlockEditor(root, options)` owns
block composition, toolbar DOM, insert/reorder/delete/type/alignment commands,
slash splitting, selection format detection and event routing. Existing
`editor-codec` and `editor-media` remain the owners of rich text and upload races.

The adapter supplies `getBlocks`, `setBlocks`, `renderBody` and optionally
`onRender`, `beforeMutation`, `onMutation` and localized `t(key, fallback)` copy.
`renderBody` retains consumer media fields, URL validation, previews and upload
controls. Store's Markdown projection and Pool's paired draft/revision baseline,
undo history, diary context and email restrictions remain in their adapters.
The composer never copies blocks when rendering or reordering: asynchronous media
operations continue to resolve the captured object through `editor-media`.

```js
import { createBlockEditor, createBlockModel } from '@dustwave/admin-shell/block-editor';
const editor = createBlockEditor(root, {
  model: createBlockModel(),
  getBlocks: () => blocks,
  setBlocks: value => { blocks = value; },
  renderBody, // consumer's editable fields and media controls
  onRender: () => syncDraftFields(blocks)
});
editor.bind({ actions: formattingAndMediaActions, input: updateAuthoredField });
editor.render();
// editor.destroy() removes listeners; bind() also removes any previous binding.
```

`bind` routes block commands, format/media actions and keyboard Enter, with
consumer hooks for focus, pointer, clipboard, undo and field updates. `run`
wraps handlers for consumers with multiple editing contexts. `beforeClick` and
`beforeKey` may return `false` to stop dispatch. `outside` is called outside
that context wrapper so adapters can close the specified root without changing
an unrelated active draft. Binding does not publish or persist anything.

Invalid constructor arguments throw `TypeError`; callback exceptions propagate.
Invalid JSON throws by default; `invalidJson: 'empty'` preserves Store's tolerant
import contract. Unknown block/provider/alignment values use established text,
YouTube and left defaults. Model type/provider getters are evaluated on use so
email editors can restrict their palette. Decorative-image coercion and alt
clearing are explicit model policies; gallery images keep the existing strict
boolean contract. Invalid movement and attempts to delete the last block return
`false`. Each consumer can roll back its gitlink and adapter together.

## Guided provider setup (0.16.0)

Import the HTML renderers from `@dustwave/admin-shell/provider-setup`.
They work without JavaScript and accept plain text for status, title, description,
and the primary button label. The consumer supplies authenticated, root-relative
POST routes and can include its CSRF token in the hidden `csrf` field. Omit an
action to show the guide without accepting submissions.

Set `showGuide: false` on either provider card when the consumer links to its own help. Form fields, permission confirmations and account actions keep their normal behavior. Pass `buttonLabel` to `renderR2TokenForm` to label a same-bucket credential replacement.

```js
import { renderR2Card, renderStripeCard } from "@dustwave/admin-shell/provider-setup";

const stripe = renderStripeCard({
  status: account.statusLabel,
  description: account.nextStep,
  action: routes.startStripe,
  checkAction: routes.refreshStripe,
  csrfToken,
  existingOAuth: policy.canConnectExistingAccount,
  resume: account.onboardingStarted,
  ready: account.ready
});
const r2 = renderR2Card({
  status: storage.statusLabel,
  action: routes.connectStorage,
  csrfToken,
  values: { accountId: storage.accountId, bucket: storage.bucket, jurisdiction: storage.jurisdiction },
  connected: storage.connected
});
```

**Stripe.** The start form submits `mode=new` or `mode=reuse`. Enable
`existingOAuth` only for an integration eligible to connect an existing Stripe
account. Its second button then submits `mode=existing`. With `resume`, the
only start mode is `resume`. With `ready`, only an enabled status-check action
is shown. The separate check form posts no mode. The consumer authenticates
each request, issues fresh hosted links or starts OAuth, reconciles provider
events, and assesses readiness for its required payment and payout capabilities.
Show test-mode and outstanding requirements in the status and description.
Determine the status from Stripe’s account data after a return.
[Hosted onboarding](https://docs.stripe.com/connect/hosted-onboarding) and
[reusing business details](https://docs.stripe.com/connect/networked-onboarding).

**Cloudflare R2.** The connection form submits `accountId`, `bucket`,
`jurisdiction` (`default`, `eu`, `us`, or `fedramp`), `accessKeyId`,
`secretAccessKey`, and an explicit `privateConfirmed=yes`. Credentials are
entered fresh. The optional `connected` flag collapses the replacement form.
The operator attests to the bucket and key settings. An authenticated read
proves the key can read the object. The operator or a management API with
independent permissions must establish the bucket’s public settings and the
scope of that key. The consumer validates payloads and CSRF, protects secrets
at rest and in logs, and records the result of its connection test.
[Token permissions and jurisdictions](https://developers.cloudflare.com/r2/api/tokens/)
and [public bucket settings](https://developers.cloudflare.com/r2/buckets/public-buckets/).

A missing status, invalid rendered action, or unknown displayed jurisdiction
throws a `TypeError`. Actions accept literal root-relative route paths. The
consumer owns the surrounding document, styling, links to product support, and
submission error messages. Add `form-action 'self'; base-uri 'none'` to the
page’s Content Security Policy when its other forms permit it. Style
`.provider-card`, `.provider-card--stripe`, `.provider-card--r2`,
`.provider-status`, `.provider-guide`, and `.provider-form` in the app.

A consumer may pass `resetHref` to the Stripe card to link to its reset confirmation screen. The consumer verifies the active connection and owns the reset operation. With `guideAction`, the R2 card opens Cloudflare and asks for the bucket dashboard URL. The consumer validates it and can use `renderR2TokenForm({ action, csrfToken, accountId, jurisdiction, bucket })` to collect a bucket-scoped R2 token or an existing S3 key pair. Once the consumer supplies a validated bucket location, the handoff links directly to the account and user token forms for its Cloudflare account. The user chooses the specified object permission and selects only the named bucket. Cloudflare defaults to all buckets. The required scope confirmation is the user’s attestation. Form actions are root-relative. Provider verification and credential storage belong to the consumer.

**Upload access (0.19.0).** Both R2 renderers default to read-only setup. To request upload access, pass `storageAccess: "uploads"` and a nonempty `uploadConsent` label to both renderers. The label is plain text. Name the app that will store the encrypted credential and the uploads the user authorizes. The guide instructs the user to select **Object Read & Write** for a single private bucket.

Every upload-mode form submits `storageAccess=uploads`, including the bucket URL step. Credential forms require two unchecked boxes, `privateConfirmed=yes` and `uploadConsent=yes`. The consumer validates its allowed access mode and both confirmations before saving the encrypted credential. The bucket URL step does not authorize credential storage. A legacy form with no `storageAccess` field requests read-only access. An unknown mode or a missing upload consent label in uploads mode throws a `TypeError`.

If creating or clicking a Blob download link fails, the download helper attempts to remove the anchor and revoke its object URL immediately, then propagates the original error.

## Table row controls

Load `@dustwave/admin-shell/table-rows-browser` before the dashboard script.
`DustWaveAdminShellTableRows.createHeader(document, { key, value, rowsLabel, allLabel, onChange })`
returns an unstyled header with a count status and a labeled group of pressed-state
buttons. Use a unique table key per page. The callback receives `"25"`, `"50"`,
`"100"` or `"all"`. Use `normalizeSize(value)` when reading saved preferences.
Missing and unsupported values select 25.

Call `updateCount(header.querySelector("[data-table-count]"), { shown, total, formatTotal, formatRange })`
after filtering, paging or sorting. Supply a localized total formatter and a
range formatter taking the number shown and the formatted total. Pass a null
`shown` while loading. `hasMore(shown, total)` tests whether more matching rows
remain. Each dashboard owns its filters, persistence, cursor requests and CSV scope.

The rich and timed-text formatting toolbars have one Tab stop. Left, Right, Home
and End move between controls. Pointer presses retain the text selection.

Pass an existing `input` or textarea to the multi-item control to preserve its
label, name and form fallback. An optional non-global `separator` regex splits
pastes and recognizes delimiter keys. `normalize(part)` returns the stored
value or an empty string to keep invalid input editable. `limit` applies after
deduplication. `committed()` excludes pending text, `values()` previews valid
entries and `commit()` retains rejected text for consumer-owned validation.

### Multi-email field

Import `createEmailList` from `@dustwave/admin-shell/email-list` and include
`@dustwave/admin-shell/email-list.css`. Supply the document, then options with
`id`, `label`, `hint`, `error`, `removeLabel(value)`, `values`, `limit`,
`normalize(value)` and `onChange(values)`. The normalizer returns a canonical
mailbox or an empty string. Invalid and excess text stays editable. Changes
include pending text to survive redraws. Call the returned element's
`validate()` before saving and validate again on the server. An empty field
is valid. The component uses the existing multi-item keyboard and paste controls.

## Editing existing source

Use `openFrontmatter(source, yaml)` from `@dustwave/admin-shell/editor-source`
with the consumer's YAML 2 parser. Read `data` and `body` without mutating them.
Call `patch(changedKeys, nextBody)` with validated values. Omit the second argument
to preserve the body. No-op edits return the original bytes. A changed collection
value replaces that value as a unit. Use a site adapter where list items carry
comments or presentation details. Ambiguous YAML and changes that fail a second
parse throw before the caller writes anything.

`proseRegions(body)` returns candidate lines with start and end offsets. Markup,
scripts and embeds remain in the source. This helper neither authorizes writes
nor sanitizes Markdown. Check the final document with the site's renderer and
recompute regions from the original source before accepting any edits.

## Passwordless admin entry

Import `mountPasswordlessEntry` from `passwordless-entry` on the public form and the separate same-origin exchange page. The form supplies a disabled submit button, a status element and, for the public request, an email input and `[data-turnstile]`. The presence of the latter selects a sign-in request on a same-origin site. The exchange clears the URL fragment and waits for confirmation by default. For direct sign-in, use a same-origin container with `data-auto-exchange` and a status element in place of the submit button. Exchange starts once the document is visible and active. Keep the destination fixed in the app and supply a link back to sign-in for expired tokens. Failed requests leave the session unchanged. Mount `mountAdminAccount` with a server-issued CSRF token and application directory endpoint on authenticated pages. Include `passwordless-entry.css`. Authorization and logout are enforced by the server.

### Multi-page navigation

Use `renderAdminNavigation(links, current, label)` from `navigation` in the site header at build time. Pass ordered `[path, text]` pairs and the exact active path. The helper escapes text and marks one link with `aria-current="page"`. Duplicate, non-root-relative or missing active paths throw. Keep routes, branding, account controls and styles in the application. Use the tabs module for panels in one document.

### Static dashboard on a separate site

Use `staticAdminPage` at build time with a trusted sign-in template and a
public editor shell. Keep all private fields, data and authorization decisions
on the API. The editor template needs a title, stylesheet, body and one
external module under `/admin/`. Invalid input fails the build.

Export the result of `await mountStaticAdmin({origin, action})` from the
sign-in module. The shared entry removes the link fragment, waits for the
page to be visible and restores access from the API on reload. The editor
module starts only after verification. Use the returned transport's `fetch`
or `openUpload` for requests to that API. No other origin receives credentials.
A denied or expired session returns to the sign-in form. Storage is scoped
to the tab and website. If storage is unavailable, reloading requires sign-in.
Only use this on a trusted site with a restrictive script policy. Any script
running on that origin could read the tab session. Prefer the existing
HttpOnly cookie mode where the deployment supports it.

### Video links and account language

`resolveVideoLink(provider, value)` accepts a public YouTube, Vimeo or Instagram code or matching HTTPS link. It returns `{id, href}` or `null`. `syncVideoField(input, link, provider, invalidMessage)` updates native validity and the preview anchor on user input. Consumers select the provider, supply localized copy, set requiredness and validate stored IDs independently. A preview makes no network request until clicked. Keep existing data untouched on initialization.

`mountAdminAccount` accepts optional `labels` as plain text, falling back to English per key. The confirmation message `confirmRemove` may contain `{email}`.
