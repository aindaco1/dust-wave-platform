# `@dustwave/test-core`

Test-framework-neutral browser Storage setup, mobile overflow assertions and
opt-in semantic evaluation.
Consumers inject runner adapters and retain fixtures, pages, viewports,
product assertions, browser installation, and runner configuration.

## App Intents

The optional Node export `@dustwave/test-core/app-intents` provides
`assertAppIntentPreview({ standard, preview, toolIDs })`. Pass parsed
`Metadata.appintents/extract.actionsdata` JSON from two builds made with the
same toolchain and a nonempty array of unique approved action identifiers.
The CLI reads the two app bundles in that order.

```sh
node scripts/check-siri-preview.mjs "$STANDARD_APP" "$PREVIEW_APP" ShowItemIntent CountItemsIntent
```

The check throws on unknown metadata versions, malformed required fields,
existing tools in the standard app, missing shortcut coverage or drift outside
the three tool annotations in Xcode 27.3 version 1 extracts. It compares the
complete documents, including order within arrays. By default it accepts only
promotions of existing actions. For new actions in the same preview, list
their unique identifiers in `additionalToolIDs` or pass them after `--add`.
Each must be absent from the standard build and declare macOS 27.3 as its
introduction. The shortcut inventory must still be identical.

```sh
node scripts/check-siri-preview.mjs "$STANDARD_APP" "$PREVIEW_APP" ShowItemIntent --add ReviewItemIntent
```

Check both builds against each consumer’s known
inventory separately. This assertion cannot detect a removal shared by both
builds or establish live Siri recognition.

For a first integration with no prior intents, use
`assertNewAppIntentTools({ preview, toolIDs })`. It requires an exact inventory
of discoverable tools introduced in macOS 27.3 and no shortcut declarations.
Use the [SwiftPM probe](../../tools/macos-development/README.md#first-time-swiftpm-adoption)
to check a development executable. Also verify absence from the standard
build and check each app’s permissions and behavior independently.

## Browser Storage

`createStorageShim` provides an in-memory Web Storage-shaped object with
string keys and values. `syncBrowserStorageGlobals` does nothing when its
target has no `window`; otherwise it reuses usable existing browser storage
or installs a shim on both the target and its window.

## Horizontal overflow

`expectNoHorizontalOverflow` uses the consumer's `page.evaluate` and
`expectTarget.poll` to compare document overflow against `tolerancePixels`
(default: 1). It throws `TypeError` when either required adapter is missing
and `RangeError` for a non-finite tolerance or one outside zero through 100.
Assertion failures propagate through the injected test runner.

## Optional test tooling

`consumer-pin` and `documentation` are opt-in Node entries. The main entry remains
free of Node filesystem, Git and SQLite imports. See the
[capability guide](../../docs/capabilities.md#pin-checks-and-upgrades) for pin and
lockfile assertions; all expected values remain in the consumer.

`documentation` accepts an explicit list of absolute Markdown paths and required
relative paths. It handles local inline links, percent-encoded paths/anchors,
ATX heading collisions and fenced examples. Consumers own discovery and content
policy. The default propagates malformed-link/read failures; `malformedLinks:
'report'` records them as errors. `restrictToRoot` rejects lexical parent-path
escapes, not symlink traversal; this is a checker for trusted repository files,
not a sandbox or a complete Markdown renderer. Remote links are not fetched.

`sqlite-d1` accepts a consumer-created SQLite connection and imports no SQLite
runtime itself. Its statement contract is exercised with Node 22 and 24's
`node:sqlite` (`prepare`, `run`, `all`, `get`, `setReturnArrays`, `exec`). Consumers
own Node compatibility, migration transactions, foreign keys and closing even
after setup failures. `batch` accepts statements from the same adapter, executes
their `run` operations in a transaction, and rolls back on error. It does not
reproduce D1 query-batch results, sessions, dump, durability or all metadata:
timing/size are zero placeholders and sessions/dump throw. Keep real Worker/D1
integration checks. Shared SQLite behavior tests skip only when Node lacks the
builtin; the Node 22/24 CI lanes run them.

## Advisory Jev evaluation

The opt-in `jev` entry creates atomic choice questions, validates complete Jev
responses, routes near ties/unknown models to review, and collects advisory
batch evidence. Cases may include an optional `reference` string for comparisons;
questions explicitly prohibit crediting source facts absent from the candidate.
`callCloudflareJev` makes one request with a timeout through body
consumption, bounded response streaming, rejected redirects and sanitized errors.
It reuses Worker Core's bounded response reader. No credentials are discovered
or stored by this entry. Cache and gateway logging are disabled in the request;
these headers do not establish the provider's retention policy.

Consumers own source allowlists, synthetic fixtures, render capture, rubrics,
credential acquisition, cost estimates/caps, calibration labels, evidence storage
and release policy. `evaluateJevCases` validates the entire batch and explicit
question budget before requests, saves raw answers through `onProgress`, stops
on the first error, and never retries. Omit `call` for a request preview, which
stays incomplete. A completed report means evaluation completed, not that cases
passed. `releaseAccepted` always remains false. `minimumMargin` and recognized
`models` are supplied by the consumer; no threshold is claimed to be calibrated.

The minimum margin is inclusive and compared using the canonical decimal values
of the supplied probabilities and threshold. For example, `0.48 - 0.38` meets
`0.10`; the immediately lower decimal value still routes to review. Raw
probabilities and the ordinary floating-point `margin` remain unchanged in
reports. Ties, uncertain choices and unknown models always require review.

Request payloads are capped at 32,000 UTF-8 bytes. Model context/cost policies
remain consumer-owned. Empty/malformed answers, mismatched question keys,
invalid probabilities/usage and unfinished provider results cannot become passes.
This is development tooling; importing it does not add model calls to consumers.

## Reference

See the [public exports](package.json), [source contracts](src/), and
[behavior tests](test/). Follow the shared
[consumer adoption guide](../../docs/consumer-adoption.md) when updating a pin.

## Rendering fixtures

`rendering` exports `waitForStableRendering` (bounded font readiness plus two
animation frames) and `applyTextScale` (routed same-origin CSS under an injected
path prefix). It accepts a Playwright-compatible page without importing Playwright.
Consumers own viewport sizes, markup, routes, screenshots and assertions.

## Localized page audits

`./hreflang` reads alternate-language declarations from a parsed XML sitemap. Pass the expected languages for the canonical URL to `auditHreflang` with the HTML document, route, page language and site origin. It returns an array of diagnostics. Pages with neither expected nor rendered alternates pass. Sites choose their pages and supply parsed documents.

## Canonical sitemap directive

`hasCanonicalSitemap(robotsText, siteBase)` from `./robots` tests for the site's exact `Sitemap: <origin>/sitemap.xml` line. Leading and trailing whitespace on the line are allowed. Missing, commented and suffixed directives return false. This checks the Dust Wave publishing convention. Callers choose their origin and diagnostics.

The optional `page-metadata` entry checks parsed public HTML for a page title and the social metadata required by Store and Pool. It flags a title when a second entity decode is needed to recover the visible page heading.
