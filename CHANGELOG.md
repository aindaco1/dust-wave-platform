# Changelog

## 0.100.0 - 2027-01-01

- Worker Core 0.30.0 adds independent passkey sessions with one-use enrollment approvals, an optional D1 store and browser helpers for app-local sign-out. Consumers provide their WebAuthn library and own identity, routing, data and recovery. Existing passwordless and browser-proof exports are unchanged.

## 0.99.0 - 2026-12-28

- Worker Core 0.29.0 adds optional card statement rules, a bounded Stripe prefix lookup and per-charge suffix fields. Admin Shell 0.35.0 adds a matching live preview and character counter. Existing Stripe clients keep their original behavior.

## 0.98.0 - 2026-12-27

- Tax Core 0.6.0 checks 19 state sources. Whole-ZIP estimates require matching general rates and consistent boundaries. State calendars, source dates, local limits and geographic exclusions preserve regional fallback.

## 0.97.0 - 2026-12-27

- Tax Core 0.5.0 builds reviewed general-rate estimates from eight state feeds, tracks source age independently and keeps the 90-day cutoff. Pool, Store and Burners can pin the same Worker data.

## 0.96.0 - 2026-12-27

- Admin Shell 0.34.0 adds responsive Turnstile options. Passwordless sign-in shows the widget only when the visitor needs to interact.

## 0.95.0 - 2026-12-27

- Admin Shell 0.33.0 accepts supported video links and identifiers and allows localized account controls.

## 0.94.0 - 2026-12-27

- Admin Shell 0.32.0 previews a derived field while the editor types and preserves an existing identifier. Products retain their naming and collision rules.

## 0.93.0 - 2026-12-26

- Admin Shell 0.31.0 builds and opens a static dashboard on its public site with a tab-scoped API session.
- Worker Core 0.28.0 adds opt-in bearer sessions with exact site checks for static admin clients. Existing cookie policies remain the default.

## 0.92.0 - 2026-12-26

- Worker Core 0.27.0 pairs branded HTML with plain text for sign-in links using the existing transactional email theme.
- Admin Shell 0.30.0 adds accessible links for multi-page dashboards and optional direct sign-in after a one-time email link opens in a visible tab.

## 0.91.0 - 2026-12-26

- Worker Core 0.26.0 adds one-time login, session and admin directory helpers with injected permission and persistence policies.
- Admin Shell 0.29.0 adds opt-in passwordless sign-in and account controls for separate public and admin origins.

## 0.90.0 - 2026-12-26

- Admin Shell 0.28.0 provides source-preserving frontmatter patches and prose offsets for mixed Markdown documents. Consumers supply the YAML parser and their own validation and publication policies.

## 0.89.0 - 2026-12-26

- Worker Core 0.25.0 adds an opt-in HTML layout for transactional notices. Consumers retain branding, field selection, links, plain text and delivery policy.

## 0.88.0 - 2026-12-26

- Design Core 0.4.0 adds an opt-in native select caret with adjustable spacing, right-to-left layout and a forced-colors fallback.

## 0.87.0 - 2026-12-26

- Admin Shell 0.27.0 adds an accessible email list extending the existing multi-item control. Form Core 0.2.0 adds opt-in single-address and bounded recipient-list validation.

## 0.86.0 - 2026-12-26

- Add Form Core 0.1.0 for localized field validation, private-by-default projections and typed answers. Sites retain placement and delivery policy.

## 0.85.0 - 2026-12-26

- Worker Core 0.24.0 adds optional strict Turnstile hostname and action checks with a bounded verification request. Existing callers keep their verification policy.

## 0.84.0 - 2026-12-23

- Admin Shell 0.26.0 adds a single appearance button for dark stylesheets and root themes. Matching the device clears the manual choice. Existing three-way selects keep their explicit choices.

## 0.83.0 - 2026-12-23

- Timed text 0.12.0 measures visible characters, line length and reading speed and flags out-of-order, overlapping and out-of-bounds cues. Apps choose which warnings to show.
- The local [Common Voice benchmark](tools/common-voice/README.md) compares English and Spanish recognition with optional Auto Subtitle language repair. It accepts an authorized local sample or synthesized test clips and includes no recordings.
- An English-to-Spanish line expansion test uses aggregate character counts from YouTube-Commons.

## 0.82.0 - 2026-12-23

- Drift games 0.1.0 adds a playable TypeScript starter with a shared fixed-step loop, keyboard, touch and controller input, web and app builds, and Steam depot preparation. Run `npm run drift:new -- ../star-run`.
- The workspace's DOM tests use htmlparser2 11.0.0 with domutils 4.1.2 to clear the dependency audit. Consumer dependencies are unchanged.

## 0.81.0 - 2026-12-23

- Blood desktop 0.1.0 starts pinned macOS and Linux apps with native window defaults, keyboard controls, a first-frame check and update progress. Run `npm run blood:new -- ../field-notes`. Blood and GPUI now share the setup and verification of the Platform submodule.

## 0.80.0 - 2026-12-23

- GPUI 0.1.0 starts pinned Rust desktop apps with native window defaults, keyboard navigation, accessible controls and update progress. Run `npm run gpui:new -- ../field-notes` to create a standalone consumer.

## 0.79.0 - 2026-12-21

- Finder Quick Action builder 0.1.0 generates and verifies Automator workflows and can install them in the user's Services folder. Consumers supply the worker, icon and file types.

## 0.78.0 - 2026-12-20

- Admin Shell 0.25.0 shares accessible field descriptions and tooltip controls for static and dynamically rendered dashboards. Consumers supply their labels, help text and styles.

## 0.77.0 - 2026-12-19

- Site Shell 0.11.0 spaces sharing controls, adapts the image dialog to wide screens, and supports site typography, artwork layouts, marks and prepared Stories.

## 0.76.1 - 2026-12-19

- Site Shell 0.10.1 keeps all eleven share targets on two rows in a 320px dialog and separates the artwork preview from matching page colors.

## 0.76.0 - 2026-12-19

- Site Shell 0.10.0 adds optional Instagram artwork, ordered destinations, canonical-page sharing and build-time validation of large social previews.

## 0.75.0 - 2026-12-18

- Site Shell 0.9.0 adds a compact share dialog, a destination filter, reusable copy fallback and server-rendered social cards. Existing share bars keep their defaults.

## 0.74.0 - 2026-12-18

- Site Shell 0.8.0 adds an optional responsive share bar and local icons. It handles device sharing, copy feedback and Mastodon selection. Existing links can use a subset of destinations, including SMS, and a message separate from the email subject.

## 0.73.0 - 2026-12-18

- Site Shell 0.7.0 builds social and email share links from a consumer-provided title and public URL. It validates Mastodon server names before creating an HTTPS share link.

## 0.72.0 - 2026-12-17

- Admin Shell 0.24.0 can enhance an existing field, retain rejected entries for correction and enforce a consumer-supplied item limit.
- A read-only consumer audit compares committed pins, imports, lockfiles and release notes with a selected Platform revision.

## 0.71.0 - 2026-12-17

- Admin Shell 0.23.0 shares keyboard navigation and selection handling for both editor modes.
- Test Core 0.9.0 adds opt-in social checks, scoped axe runs and static preview file verification.
- Build Core 0.3.0 renders offline posters from explicit asset maps using an injected browser.

## 0.69.1 - 2026-12-17

- Build Core 0.2.1 pins esbuild 0.28.2 for CSS and JavaScript minification. Consumers should update their exact esbuild pin with this release.

## 0.69.0 - 2026-12-16

- Admin Shell 0.22.0 adds an accessible multi-item input for browser editors, with removable items, paste and keyboard support.

## 0.68.0 - 2026-12-13

- Worker Core 0.23.0 adds browser key proofs for session resumption and rejects ambiguous cookies with an opt-in reader.

## 0.67.0 - 2026-12-05

- Admin Shell 0.21.0 provides accessible 25, 50, 100 and All controls and localized visible-range counts for admin tables.

## 0.66.0 - 2026-12-04

- Test Core 0.7.0 checks rendered titles and required social metadata in Store and Pool builds.

## 0.65.0 - 2026-12-04

- Worker Core 0.22.0 groups existing UTM media into campaign channels for transaction reporting.

## 0.64.0 - 2026-11-25

- Worker Core 0.21.0 classifies local event minutes as unique, repeated or missing without selecting a repeated start.

## 0.63.0 - 2026-11-25

- Test Core 0.6.0 checks for an active canonical sitemap directive in robots.txt.

## 0.62.0 - 2026-11-25

- Worker Core 0.20.0 adds RFC 5545 TEXT escaping and UTF-8 content-line folding.

## 0.61.0 - 2026-11-25

- Test Core 0.5.0 checks generated HTML against consumer sitemap language declarations and preserves canonical URL diagnostics.

## 0.60.2 - 2026-11-25

- Release Core 0.7.2 bounds synchronous file hashing to a 256 KiB read buffer, including backup manifest creation and verification.

## 0.60.1 - 2026-11-25

- Media Core 0.7.1 also accepts Uint8Array image prefixes from another browser window.

## 0.60.0 - 2026-11-25

- Worker Core 0.19.0 selects readable text from a caller-owned palette and encodes standard or URL-safe Base64 with a native fast path.
- Media Core 0.7.0 recognizes JPEG, PNG and WebP signatures in a byte view.

## 0.59.0 - 2026-11-25

- Document Core 0.2.0 lets bounded importers skip an unterminated final row when no field survived their limits.

## 0.58.0 - 2026-11-25

- Document Core adds bounded CSV rows and ordered, local PDF page assembly.
- Media Core adds a bounded PNG header probe for pre-decode size checks.
- Worker Core adds date-only month arithmetic. Admin Shell cleans up failed Blob downloads.

## 0.57.1 - 2026-11-20

- Admin Shell 0.20.1 opens Cloudflare’s account or user R2 token form directly for the selected bucket’s account.

## 0.57.0 - 2026-11-20

- Admin Shell 0.20.0 lets consumers place provider guides on a separate help page and label a credential replacement action.

## 0.56.0 - 2026-11-19

- Worker Core 0.17.0 adds a cent-rounded, whole-percentage tip calculation. Each consumer chooses its defaults, cap and payment destination.

## 0.55.0 - 2026-11-19

- Admin Shell 0.19.0 adds optional single-bucket R2 upload setup. Each consumer supplies the credential-storage consent label. Read-only setup remains the default.

## 0.54.0 - 2026-11-19

- Admin Shell 0.18.0 adds a browser appearance selector for system, light and dark modes. Each consumer supplies its own stylesheet, control and preference key.

## 0.53.0 - 2026-11-19

- Admin Shell 0.17.0 adds an optional Stripe reset review link and a guided, single-bucket R2 credential handoff.

## 0.52.0 - 2026-11-19

- Admin Shell 0.16.0 adds guided Stripe and private R2 setup cards. Consumers supply the account status, form routes, CSRF token, and authorization checks.

## 0.51.1 - 2026-11-18

- Worker Core 0.16.1, Tax Core 0.4.1 and Shipping Core 0.2.1 apply each GitHub,
  tax and USPS request deadline through its response body. The public raw Fetch
  helper still releases its timer at headers. Consumers retain quote and retry policy.
- Desktop Core 0.3.1 repairs pending report state after an interrupted receipt save.
  Admin Shell 0.15.1 preserves the active editor binding when an older cleanup runs.
- Recovery verification checks each required R2 object against the checksummed
  inventory. Capture and verification scope credentials to the subprocess using them.
- The scheduled open-tax refresh uses the same patched Node 24 version as CI.

## 0.51.0 - 2026-11-18

- Desktop Core 0.3.0 adds an opt-in GitHub issue artifact writer for versioned
  reviewed Markdown, with bounded reconciliation and durable uncertain-create
  protection. Matching content avoids redundant artifact versions.
- Serialized report groups may mirror consumer-selected diagnostics after saving
  a confirmed issue receipt. Artifact failures leave report delivery intact;
  existing consumers remain unchanged until independently adopted and deployed.

## 0.50.0 - 2026-11-17

- Add `@dustwave/admin-shell` 0.15.0 block editor with shared model, toolbar,
  composition, identity-preserving commands, slash insertion and event routing.
  Store/Pool adapters retain codecs, media policy, drafts and publishing.
- Keep classic-script and module consumers on one implementation; add model,
  movement, media identity, accessibility and binding lifecycle coverage.

## 0.49.1 - 2026-11-03

- Site Shell 0.6.1 includes the visible empty-cart total in its accessible name, including before the provider or cache is ready. Consumer translations remain authoritative.
- Release Core 0.7.1 pins smol-toml 1.9.1; consumers advance their exact tooling dependency and Platform gitlink together.

## 0.49.0 - 2026-10-31

- Release Core 0.7.0 adds a fail-closed digest check that consumers run before publishing a successful off-device copy receipt. The verified copy must match the SHA-256 selected before copying began.

## 0.48.0 - 2026-10-31

- Release Core 0.6.0 binds retention plans to their backup directory and verified archive hashes. Consumers validate the complete saved plan against current retention before pruning. Regenerate version 1 previews before execution.

## 0.47.0 - 2026-10-31

- Worker Core 0.16.0 adds a 23-hour pre-send cutoff for outbox retries, including jobs checkpointed by older workers.

## 0.46.0 - 2026-10-28

- Site Shell 0.6.0 adds an injected SDK instance loader for early checkout initialization. Concurrent warmup/mount callers share an instance per key/options; failures remain retryable. Pool and Store retain separate Stripe payment/session lifecycles.

## 0.45.0 - 2026-10-27

- Site Shell 0.5.0 shares email/ZIP readiness, debounced preparation, stale-response guards, detail signatures and one-time payment reveal. Consumers retain Stripe/payment policy and form markup.
- Tax Core 0.4.0 adds attributed US postal consistency and conservative open local-tax snapshots with explicit-output refresh utilities. Unknown, ambiguous and stale coverage remains unresolved; consumers choose fallback and taxability.
- Design Core 0.3.1 keeps mobile/touch inputs at a minimum 16px to avoid Safari focus zoom while respecting larger text settings.

## 0.44.0 - 2026-10-21

- Site Shell 0.4.0 adds a single-flight classic script loader with failed-tag cleanup and retry.
- Admin Shell 0.14.0 adds identity-based asynchronous media targets and paired draft revision/snapshot recovery.
- Node Core 0.1.0 adds argument-vector subprocess capture, bounded output, cancellation and process-group teardown; local HTTP server drain; and sourceable runtime selection with consumer-owned version floors.
- Test Core 0.4.0 adds stable-rendering and CSP-compatible text scaling fixtures.
- Consumers retain SDK URLs, models, error copy, executable/environment policy, storage, deployment and release authority.

## 0.43.1 - 2026-10-05

- Release Core 0.5.1 pins smol-toml 1.9.0 to resolve
  GHSA-r4xh-jqrq-34v2 while preserving the Wrangler parsing and inventory API.
  Consumers adopt the patched tooling and immutable gitlink together.

## 0.43.0 - 2026-10-04

- Admin Shell 0.13.0 adds a reusable media removal control for image fields,
  content blocks, gallery items, and posters. It exposes native button state and
  invalidates late upload results after removal or another selection. Consumers
  supply labels, styling, reference updates, pending-file cleanup, and save policy.

- Media Core 0.5.0 adds bounded FFmpeg framehash aspect-ratio normalization.
  Equivalent PNG density ratios compare equally while decoded pixels, dimensions,
  real aspect changes, and animation timing remain intact. Pool owns decoding
  and publication validation; other consumers can adopt the opt-in helper.

## 0.42.0 - 2026-09-25

- Apple Support 0.1.0 extracts Foundation-only bounded delivery, matching receipts and MetricKit stack projection. Desktop Swift 0.3.0 re-exports the original diagnostics API.
- Qt 0.1.0 adds explicit reviewed-byte delivery and a checksum-pinned Sparkle 2.10.0 bridge. Product UI, consent, storage and release authority remain consumer-owned.
- Desktop Core 0.2.0 supports injected legacy issue markers and an optional initial grouping state, preserving default behavior for existing relays.

## 0.41.0 - 2026-09-25

- Desktop Swift 0.2.0 shares Sparkle lifecycle, framework-free launch policy,
  bounded reviewed-report transport and receipt checks. Consumers retain their
  exact characterized Sparkle versions, launch/busy policy and XPC boundaries.
- Desktop Core 0.1.0 extracts reviewed-report serialization, retry receipts and
  GitHub issue reconciliation behind injected product/provider adapters; adds
  bounded JavaScript reviewed-send and Tauri download progress mechanics.
- Release Core 0.5.0 shares Tauri manifest assembly and GitHub asset naming.
- Consumers pin and validate independently. No app release or relay deployment
  is performed by this source migration.

## 0.40.2 - 2026-09-24

- Test Core 0.3.1 compares Jev's inclusive minimum margin using exact canonical
  decimal values. A mathematical .10 gap no longer becomes a review because of
  binary subtraction. Values below the threshold, ties, uncertain answers and
  unknown models remain review; raw evidence and consumer policies are unchanged.
- Podcast Visualizer characterized the recorded .48/.38 boundary response and
  adjacent values. Consumers adopt this patch through independent pins; no app
  generation, native or timed-text behavior changes.

## 0.40.1 - 2026-09-23

- Timed Text 0.11.2 keeps an earlier source boundary when a greedy merge would
  strand a short ending at a word, character or duration limit. Explicit keeps,
  speakers, pauses, text and source timings remain protected.
- Dialogue policy is now `dialogue-reflow-v2`. Consumers that persist the policy
  identifier must continue accepting v1 revisions without regrouping them.

- Extract shared local speech and Apple generation adapters into `native/`, with
  compatibility coverage for the three existing FluidAudio versions. Keep each
  consumer's prompts, formatting rules, model installation, and release authority.
- Add a read-only native consumer pin check and native CI matrix. Native
  consumers retain their existing FluidAudio pins; Jev policy is unchanged.

## 0.40.0 - 2026-09-22

- Test Core 0.3.0 adds an opt-in Jev choice evaluator and bounded Cloudflare
  transport. Consumers retain fixtures, rubrics, credentials, calibration,
  spending and release decisions. Reports are advisory; malformed or partial
  responses never pass. No existing test or runtime entry invokes the model.

## 0.39.1 - 2026-09-16

- Tax Core 0.3.1 uses Cloudflare-compatible manual redirect handling and rejects every 3xx response before reading its body. Live New Mexico GRT and ZIP.TAX lookups no longer fail before sending their request in the Worker runtime; credentials are never forwarded to a redirect destination.
- Regression coverage recreates Cloudflare's supported redirect modes and verifies redirect rejection. Pool adopts the corrected provider transport; other consumers remain independently pinned.

## 0.39.0 - 2026-09-16

- Admin Shell 0.12.0 provides one classic-browser/module editor codec, correct nested bold/italic rendering, local image preview caching and sandboxed-preview thumbnails, and optional image descriptions with advisory notices. Empty text placeholders remain distinct from malformed content.
- Shared admin feedback converts validation and request failures to readable English/Spanish with consumer-supplied field names. Original response diagnostics remain available on the error object.
- Design Core 0.3.0 adds opt-in editor containment, wrapping, panel stacking, spacing, and responsive media mixins; consumers retain their selectors and visual design.
- Pool adopts the shared functions through its domain adapters. Other consumers remain independently pinned.

- Detect variable-length GitHub App installation tokens in the tracked-secret scanner, including JWT dots, underscores, and hyphens. Existing token formats and value-free diagnostics remain supported.

## 0.38.0 - 2026-09-14

- Add fresh-checkout starter recipes for Worker/admin and scheduled previews plus a Jekyll build using the independently pinned template. CI verifies exact pins, narrow installs, behavior and drift rejection.

- Share lazy first-frame video posters in Site Shell 0.3.0 with explicit page/document-base URL policy and consumer-owned global/cache names.

- Add one-attempt Notion JSON transport with bounded response streaming, explicit API version, cancellation and fail-closed redirects; retry and error-presentation policy remains with each consumer.

- Share characterized backup retention selection, evidence-age classification and read-only encrypted receipt inspection, preserving consumer execution authority.

## 0.37.0 - 2026-09-14

- Publish typed admin client, tabs, dirty-controls, unsaved-change and Turnstile entries.
- Share response byte limits through the existing request stream mechanism and add digest-based text comparison without changing synchronous token behavior.
- Add opt-in test helpers for immutable consumer pins, policy-driven local documentation validation and an injected SQLite D1 adapter.
- Extract bounded dependency-audit classification/retries with consumer-owned execution and severity policy; use it for Platform's high-threshold audit.
- Document capability selection, first-batch adoption and independent rollback requirements.

## 0.36.0 - 2026-09-09

- Added Worker Core 0.13.0 email delivery defaults: automated-message headers and consumer-supplied reply addresses, without changing message content, recipients or unsubscribe controls.
- Preparation is explicitly performed before outbox freezing; previously attempted messages remain immutable.

## 0.35.0 - 2026-09-07

### Added

- `@dustwave/digest-core` 0.1.0: the characterized Opportunity Radar HTML shell, responsive cards, escaping and compact display formatting. GitHub Repo Scan injects its own report presentation. Consumer grouping, text/Markdown, schedules, storage and email transport remain independent.
- Byte-for-byte source characterization and scanner injection/escaping tests. Existing packages retain their versions and behavior.

## 0.34.1 - 2026-08-25

### Fixed

- Updated `@dustwave/worker-core` to 0.12.1 so its GitHub transport uses the
  Cloudflare Workers-supported manual redirect mode and explicitly rejects 3xx
  responses instead of passing the unsupported `redirect: "error"` option to
  the runtime.
- Added regression coverage for the exact request mode, bounded redirect
  failure shape, single-attempt behavior, and omission of redirect locations.

### Security, reliability, and boundaries

- Redirects remain fail-closed and are never followed, so GitHub credentials
  cannot travel to a provider-supplied location. The change restores Contents
  API reads, writes, and workflow dispatch in Cloudflare Workers without
  changing consumer retry, repository, authorization, or deployment policy.

## 0.34.0 - 2026-08-18

### Added

- Expanded `@dustwave/timed-text` to 0.10.0 with a framework-neutral,
  punctuation-aware visual presentation planner for aligned words and bounded,
  anchor-grounded chapter planning in topic or question mode.
- The planner preserves source word IDs, acoustic timestamps, source cue
  lineage, and speaker boundaries while deriving measured one- or two-line
  visual cues and a machine-readable readability report.
- The chapter contract divides reviewed cues into bounded context windows,
  validates caller-supplied titles against exact cue and word anchors, enforces
  a YouTube-valid opening and minimum duration, and formats strict YouTube or
  Markdown chapter lists.

### Security, performance, and boundaries

- Word shapes, identifiers, Unicode controls, dimensions, timings, effective
  acoustic gaps, and every injected policy value are bounded at the package
  boundary. Speaker changes, explicit boundaries, and long pauses remain hard
  boundaries; the planner performs no inference, storage, media access, or
  network request.
- Dynamic programming is limited by a fixed candidate window. The 10,000-word
  regression fixture completes in well under the five-second contract while
  preserving every input word; chapter context planning handles its 10,000-cue
  contract in one bounded linear pass. Neither planner performs inference,
  storage, media access, or a network request. Consumers retain font metrics,
  visual style, punctuation and chapter-title policy, rendering, publication,
  and independent rollback.

## 0.33.0 - 2026-08-09

### Added

- Expanded `@dustwave/timed-text` to 0.8.0 with deterministic English editorial
  word normalization, bounded timed-word grouping, strict immutable transcript
  lineage, and bounded dialogue cue reflow.
- The linear dialogue pass joins short adjacent same-speaker fragments using
  punctuation, casing, pause, duration, word-count, and character-count
  evidence while preserving every word and the source timing envelope.

### Security, performance, and boundaries

- Editorial input, cue shapes, Unicode controls, timestamps, policies, hashes,
  identifiers, lineage, and transcript size are validated at the package
  boundary. Speaker changes and long pauses are hard reflow boundaries.
- Reflow is O(n), processes the 10,000-cue contract maximum in one bounded
  pass, and performs no inference, media access, storage, or network request.
  Consumers retain acoustic speaker attribution, optional model policy,
  approval, persistence, rendering, deployment, and independent rollback.

## 0.32.0 - 2026-08-06

### Added

- Added `@dustwave/product-video-core` 0.1.0 with a reusable declarative
  Playwright capture engine, transparent cursor stage, ProRes/VP9/HEVC render
  plans, decoded alpha-plane verification, and FFprobe codec, dimension,
  duration, and frame-count evidence.
- Added behavior coverage for the Pool-characterized flow shape, same-origin
  navigation, bounded timing and dimensions, output containment, preservation
  of existing runs, shell-free encoder arguments, and CLI availability without
  eager browser or encoder dependencies.

### Security, performance, responsiveness, and boundaries

- Capture defaults to loopback and requires explicit remote-origin authority;
  the flow cannot evaluate arbitrary JavaScript or navigate cross-origin.
  Generated output stays below an explicit workspace root and is never
  recursively deleted or overwritten. FFmpeg and FFprobe receive argument
  arrays without a shell.
- The package adds no production browser asset or request. Consumers retain
  previews, frameworks, product fixtures and selectors, capture CSS, editorial
  timing, browser/encoder installation, generated media, publication,
  deployment, and independent rollback. ADR 0003 records the boundary.

## 0.31.0 - 2026-08-06

### Added

- Expanded `@dustwave/build-core` to 0.2.0 with repeatable, explicitly
  allowlisted generated-asset roots in both the API and CLI.
- Added characterization for default-only scope, multiple roots, duplicate
  normalization, missing roots, CLI flag forms, and untouched unselected and
  vendor files.

### Security, performance, and boundaries

- Asset roots reject absolute paths, traversal, blank or dot segments, unsafe
  characters, overlong values, more than 16 entries, and any resolved path
  outside the built site without reflecting unsafe values. Every selected root
  must exist before any file is changed.
- Pool and Store can now minify their generated copies of pinned Site Shell
  scripts without adding requests or changing runtime behavior. Consumers
  continue to select roots and own source files, builds, budgets, deployment,
  and independent rollback.

### Documentation and adoption

- Recorded the active, independently reversible Platform pins for Pool
  `v1.2.19`, Store `v1.1.22`, Podcast `v0.2.26`, and the Dust Wave website
  `v1.3.0`, including the narrower package scope used by older consumers.
- Linked the separately versioned Jekyll Template `v0.1.0` adoption by Pool and
  Store and clarified that its source-upgrade workflow is not a Platform or
  Worker runtime dependency.

## 0.30.0 - 2026-08-06

### Added

- Expanded `@dustwave/design-core` to 0.2.0 with the byte-identical Pool/Store
  form controls plus their characterized layout and mixin near-overlap.
- Added compile-time policy for padding- versus width-based centered gutters
  and consumer-owned brand-title letter spacing, animation identity, mobile
  type scale, and line width.
- Added contract coverage for the exact form source, narrow exports, neutral
  policy defaults, interpolation, and the absence of product-named selectors.

### Performance, responsiveness, and boundaries

- The package remains Sass-only and adds no browser JavaScript, request,
  runtime configuration, or deployment coupling. Consumer migrations must
  prove byte-equivalent generated main/admin CSS and rerun responsive,
  accessibility, performance-budget, and full release gates.
- Tokens, selected policy values, import order, templates, content, Jekyll
  integration, credentials, deployment, and independent rollback remain in
  Pool and Store. Liquid includes and Ruby plugins remain outside Platform.

## 0.29.0 - 2026-08-06

### Added

- Added `@dustwave/site-shell` 0.2.0 with the characterized Pool/Store shipping
  option utility, deferred stylesheet activator, form-control identity helper,
  and cart-summary icon behavior.
- Replaced product-named globals in the shared mechanics with neutral Dust Wave
  globals or bounded data-attribute policy for cache, provider, event, ID
  prefix, and dataset-priority identity.
- Added framework-free browser characterization for quote selection, signature
  price labels, deferred activation, explicit control identity preservation,
  unsafe policy fallback, cached cart summary rendering, and provider cart
  opening.

### Security, accessibility, performance, and boundaries

- Policy strings are length- and character-bounded before global, storage, ID,
  or event use. Generated control IDs remain deterministic, explicit IDs/names
  are preserved, and dynamically inserted controls retain the characterized
  observer path. Shared scripts add no dependency, timer, network request, or
  storage migration and replace the same number of consumer script requests.
- Platform owns no form schema, cart provider, price or tax calculation,
  shipping quote, currency/label localization, template, style, breakpoint,
  Content Security Policy, deployment, or rollback. Pool and Store retain that
  policy in independently reversible includes and runtime adapters.

## 0.28.0 - 2026-08-06

### Added

- Added `@dustwave/release-core` 0.2.0 with shared cache-policy evidence,
  policy-injected Cloudflare admin response-rule management, and assisted
  VoiceOver/Whisper screen-reader evidence.
- Added characterization coverage for cache semantics, exact origin/path
  handling, redirect rejection, body cancellation, response-body omission,
  Cloudflare drift matching, edge-injection failure, repeated transcript
  expectations, missing recordings, and non-macOS behavior.

### Security, accessibility, performance, and boundaries

- Provider rule identities, origins, paths, target counts, diagnostics, audio
  settings, transcript phrases, and command names are bounded. Screen-reader
  commands receive argv directly without a shell; Cloudflare evidence never
  returns tokens or response bodies; cache probes cancel bodies after headers.
- Platform owns no product origin, rule identity, credential, recording
  consent, evidence-retention policy, target list, provider mutation approval,
  deployment, or rollback. Consumers inject those policies through thin,
  independently reversible adapters.

## 0.27.0 - 2026-08-06

### Added

- Added optional `@dustwave/design-core` 0.1.0 with the exact Pool/Store Sass
  overlap for base typography, buttons, content blocks, modals, and utilities.
- Recorded the explicit design-system/Jekyll boundary: shared Sass is a
  compile-time package, while Liquid includes, Ruby plugins, tokens, markup,
  content, localization, build hooks, and deployment remain consumer-owned.

### Accessibility, performance, and boundaries

- Platform locks the initial sources to both consumers' characterized hashes;
  consumer migrations must preserve generated CSS and pass their complete
  mobile, accessibility, build, security, and pre-merge suites.
- Components add no JavaScript or runtime request cost, and future consumers
  can import only the styles they use. Platform owns no breakpoint, visual
  token, template, content, asset, CSS budget, Jekyll runtime, or deployment.

## 0.26.0 - 2026-08-06

### Added

- Added `@dustwave/test-core` 0.1.0 with the exact Pool/Store browser Storage
  setup and mobile horizontal-overflow assertion mechanics.
- Kept Vitest and Playwright injected by tiny consumer adapters, so Platform
  does not add a test-runner or browser-automation runtime dependency.

### Reliability and boundaries

- Storage shims preserve the Web Storage surface used by both consumers and
  reuse an existing usable browser implementation; overflow tolerance is
  explicit and bounded, and missing page/expect adapters fail before polling.
- Platform owns no consumer fixtures, URLs, viewports, breakpoints, styles,
  content, runner configuration, browser installation, CI orchestration,
  deployment, or rollback. Consumer copies of behavior-focused accessibility
  and media tests remain independent migration evidence.

## 0.25.0 - 2026-08-06

### Added

- Added `@dustwave/worker-core` 0.12.0 durable-outbox primitives for canonical
  payload serialization and job IDs, bounded record and queue-state creation,
  terminal/due/expiry/lease classification, injected retry policy, redacted
  failure evidence, safe email/tag normalization, and Resend event mechanics.

### Security, performance, and boundaries

- Job kinds, dedupe inputs, records, metadata, email/tag values, error evidence,
  webhook tags, retry/lease policy, and timestamps are bounded or validated;
  consumer metadata cannot override lifecycle fields; errors omit messages,
  payloads, addresses, credentials, and provider response bodies.
- Platform performs no KV/D1/Queue operation, template rendering, provider
  send, retry scheduling, suppression lookup/write, order/pledge mutation,
  webhook storage effect, credential lookup, deployment, or rollback. Pool and
  Store retain those policies in independently reversible adapters.

## 0.24.0 - 2026-08-06

### Added

- Added bounded, timeout-enforced Zip-Tax v60 and New Mexico GRT lookup
  transports to `@dustwave/tax-core` 0.3.0, plus the exact Pool/Store address,
  street-parser, and provider-source normalization mechanics.

### Security, performance, and boundaries

- Provider bases require HTTPS, redirects are rejected, input and response
  sizes are bounded, deadlines abort in-flight work, and network errors never
  return credentials or raw exceptions. Provider failure messages are bounded,
  while failed New Mexico responses remain generic.
- Platform performs no provider selection or fallback, rate/taxability
  decision, tax calculation from provider data, address eligibility, checkout
  mutation, storage, credential lookup, retry, deployment, or rollback.
  Consumers retain those policies and independently reversible adapters.

## 0.23.0 - 2026-08-06

### Added

- Added a policy-injected GitHub client to `@dustwave/worker-core` 0.11.0 for
  workflow dispatch, bounded UTF-8/base64 Contents API reads and writes,
  directory listing, idempotent deletion, and Store-characterized atomic
  multi-file commits with optimistic SHA checks.
  Public-repository reads may omit a token; every mutation fails before
  transport when credentials are absent.

### Security, performance, and boundaries

- Repository paths, refs, workflows, workflow inputs, content, messages, and
  provider responses are bounded; requests time out and reject redirects;
  network errors are normalized without returning tokens or raw exceptions;
  batch updates use one non-force branch move and reject duplicate or stale
  file evidence before creating a commit.
- Platform performs no retry, repository selection, publish-mode decision,
  content construction, logging, credential lookup, route handling, provider
  mutation outside an explicit call, deployment, or rollback. Consumers retain
  those policies and independent release authority.

## 0.22.0 - 2026-08-06

### Added

- Added a policy-injected USPS OAuth/rate client to `@dustwave/shipping-core`
  0.2.0 from the characterized Pool/Store transport, including one 401 token
  refresh, domestic/international payloads, service/price normalization,
  bounded quote caching, and provider cooldown state.
- Moved the exact 95-entry Pool/Store shipping-country registry beside
  shipping-core and added an explicit-output check/write sync command for the
  Jekyll consumer snapshots.

### Security, performance, and boundaries

- Provider credentials stay inside request construction and never appear in
  result/error shapes. Mail-class lists, access tokens, and the in-memory quote
  cache are bounded; timeouts abort; 429/5xx/timeout cooldowns prevent provider
  stampedes; cached OAuth tokens are isolated by base URL and client ID.
- Platform owns no shipping eligibility, catalog, fallback/free rate, address
  policy, credentials, checkout, fulfillment, storage, route, deployment, or
  carrier account. Consumers retain configuration and independent rollback.

## 0.21.0 - 2026-08-06

### Added

- Added `@dustwave/inventory-core` 0.1.0 with shared deep-copy, count-map,
  reservation expiry, reserved-count, and inventory-state normalization
  mechanics characterized in Pool and Store.
- Made the consumers' distinct bootstrap behavior explicit: Pool keeps its
  stored campaign snapshot authoritative, while Store refreshes catalog
  metadata and preserves already-claimed counts.

### Reliability and boundaries

- Reservation TTL and bootstrap strategy are required policy; callers may
  inject time for deterministic tests. Expired reservations are removed with
  explicit cleanup evidence, and reservation updates can exclude their own
  counts when calculating availability.
- Platform performs no Durable Object transaction, KV write, catalog lookup,
  checkout mutation, reservation scheduling, order/pledge transition, route,
  credential lookup, or deployment. Consumers retain those responsibilities
  and independent rollback.

## 0.20.0 - 2026-08-06

### Added

- Added bounded streamed request bytes/text and required/optional JSON-object
  readers to `@dustwave/worker-core`, with the characterized Podcast scalar
  validation and filename/date normalization contract.
- Added provider fetch timeouts with one managed abort signal and an injectable
  transport for deterministic consumer tests.
- Added policy-injected exact-origin CORS, JSON, private JSON, and preflight
  response helpers while preserving the existing Pool/Store HTTP API.

### Security, performance, and boundaries

- Oversized declared bodies fail before consumption; undeclared streamed bodies
  are cancelled immediately after crossing the byte limit; origin reflection is
  restricted to exact consumer allow-list matches; private responses override
  caller cache and indexing headers.
- Platform owns no routes, authorization, CSRF policy, allowed-origin values,
  provider credentials, retry policy, response schema, storage, or deployment.
  Consumers retain those policies and independent rollback.

## 0.19.0 - 2026-08-06

### Added

- Added a policy-injected `@dustwave/worker-core` scoped-console factory from
  the exact Pool/Store Worker logger overlap, including child scopes, severity
  filtering, per-environment caching, and structured `Error` normalization.
- Added `@dustwave/media-core/site-catalog` with shared bounded repo-path,
  public-path, label, type, source/derivative, responsive-image, video WebM,
  manifest, and placement-budget mechanics.
- Added injected media scope, entity-slug, placement-budget, WebM-audio, and
  broken-reference policies for Store and Pool adapters.

### Security, performance, and boundaries

- Logger product/runtime/scope labels and structured error output are bounded;
  media paths reject controls, traversal, excessive length, and excessive
  known-path sets before catalog work.
- Platform sends no telemetry, performs no filesystem write or media transform,
  and owns no product/campaign content, provider, placement choice, credentials,
  deployment, or rollback.

## 0.18.0 - 2026-08-06

### Added

- Added `@dustwave/shipping-core` 0.1.0 with the independently characterized
  Pool/Store physical-item profile normalization, mixed-shipment aggregation,
  missing-metadata summary, manual USPS flat table, fallback/free quote shape,
  and delivery-option selection mechanics.
- Added explicit policy injection for origin country, fallback cents, free
  shipping, and configured option IDs so product and campaign policy remain in
  their consumer repositories.

### Reliability, performance, and boundaries

- Bounded tier, support-item, add-on, catalog, mail-class, and option lists;
  invalid quantities and missing physical metadata retain explicit failures.
- The package performs no USPS request, credential lookup, token caching,
  retry/backoff, catalog lookup outside injected data, checkout mutation,
  storage, or deployment. Store and Pool retain destination validation,
  provider transport/configuration, product/campaign rules, and rollback.

## 0.17.0 - 2026-08-06

### Added

- Added bounded, Web Platform-native signed JSON token creation and verification
  for the characterized Pool and Store passwordless-admin contract, including
  explicit expiry and required-claim checks.
- Added narrow session-cookie serialization and clearing primitives with
  validated names, paths, sizes, `SameSite`, `HttpOnly`, `Secure`, and
  non-negative `Max-Age` policy.
- Added same-origin request evidence evaluation with explicit consumer options
  for the existing missing-header and unconfigured-local behavior.

### Security and boundaries

- Tokens fail closed on missing expiry, extra segments, malformed base64url,
  invalid signatures, oversized token/payload/secret input, absent required
  claims, and expiry. Cookie input is bounded and rejects delimiter injection;
  `SameSite=None` cannot be emitted without `Secure`.
- Platform owns no user roles, session or nonce records, CSRF token, route,
  storage, credential, email, TTL selection, authorization decision, or
  deployment. Pool and Store inject those policies through thin adapters and
  retain independent rollout and rollback.

## 0.16.0 - 2026-08-06

### Added

- Added `@dustwave/worker-core` Resend/Svix verification for the characterized
  Store, Pool, and Podcast raw-body signature contract, including bounded event
  IDs, integer timestamps, multiple `v1` candidates, base64 secret handling,
  and explicit failure reasons.
- Added the shared bounded Resend error shape and pure retry classification for
  network failures, conflicts, rate limits, provider failures, and numeric or
  HTTP-date `Retry-After` guidance.

### Security and boundaries

- Webhook validation fails before event parsing on missing, malformed, stale,
  oversized, or mismatched inputs; signature work is bounded and comparisons
  use the existing constant-work primitive.
- Platform performs no email send, retry, provider lookup, webhook side effect,
  suppression, storage, or deployment. Consumers retain API transport,
  recipients, templates, consent, idempotency keys, outbox policy, credentials,
  and independent rollback.

## 0.15.0 - 2026-08-06

### Added

- Added `@dustwave/release-core` 0.1.0 with the exact Pool/Store Wrangler
  inventory, KV bulk-get transformation, and checksum-manifest primitives.
- Added canonical redacted provider-evidence and structured command-result
  normalization for consumer-owned release scripts.
- Added complete-manifest checks for path escape, duplicate, missing, changed,
  unlisted, symlink, and unsupported filesystem entries.

### Boundaries

- Platform performs no deployment, provider mutation, secret lookup, traffic
  shift, or rollback. Consumers retain commands, credentials, environment IDs,
  release gates, rollout policy, and independent deployment authority.

## 0.14.0 - 2026-08-06

### Added

- Consolidated the characterized Pool and Store PaymentIntent, SetupIntent,
  Checkout Session, Customer, and PaymentMethod operations into the shared
  `@dustwave/worker-core` 0.6.0 Stripe transport without removing Podcast
  billing operations.
- Added fetch, API-version, user-agent, and redacted observation injection for
  thin consumer adapters.

### Security and reliability

- Fail malformed webhook timestamps and blank object IDs before provider work.
- Honor Stripe's explicit retry header before status-derived classification,
  while leaving all actual retry and reconciliation policy consumer-owned.
- Send idempotency keys only for Stripe API v1 POST requests and keep API keys,
  request bodies, and customer data out of observation events.

## 0.13.0 - 2026-08-06

### Added

- Added policy-injected HTTP/CORS and baseline security-response helpers to
  `@dustwave/worker-core` 0.5.0 from the characterized Pool and Store overlap.
- Added generic timezone-aware date parts, date keys, day boundaries,
  formatting, deadline comparison, and daily-window mechanics.
- Added regression coverage for invalid origins, private/public CORS,
  serialization failures, invalid dates, and 23/25-hour daylight-saving days.

### Boundaries

- Consumers must inject their private fallback origin and continue to own
  routes, authentication, authorization, CSRF, CSP, HSTS, cache, and rate-limit
  policy.
- Pool retains campaign terminology; Store retains product and order scheduling
  policy through independently reversible adapters.

## 0.12.0 - 2026-08-06

### Added

- Added `@dustwave/site-shell` 0.1.0 with the independently characterized,
  dependency-free Pool and Store header-navigation and live-announcement
  browser behavior.
- Added `@dustwave/build-core` 0.1.0 with the exact Pool and Store generated
  CSS/JavaScript minification contract and CLI.
- Added runtime-supported IANA timezone primitives to
  `@dustwave/worker-core` 0.4.0.
- Added the exact Pool and Store New Mexico GRT starter snapshot and an
  explicit-output, fail-before-write updater to `@dustwave/tax-core` 0.2.0.
- Added Platform-owned characterization and failure-semantics coverage for
  every extracted primitive.

### Boundaries

- Pool and Store continue to own templates, visual assets, product content,
  routes, localization, domain scheduling, tax-provider policy, source builds,
  credentials, data, and deployments.
- Consumers migrate and roll back their exact Platform pin independently.

## 0.11.5 - 2026-08-06

### Fixed

- Centralized strict local and historical credential detection without
  returning suspected secret values.
- Preserved consumer-owned secret filename and fixture policy in thin local
  adapters.

### Package versions

- `@dustwave/admin-shell` 0.10.2
- `@dustwave/worker-core` 0.3.6
- `@dustwave/tax-core` 0.1.0
- `@dustwave/media-core` 0.3.0
- `@dustwave/timed-text` 0.5.0
