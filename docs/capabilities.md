# Choose an existing primitive

Start from the package catalog in the [root README](../README.md#packages), then
read the entry's failure semantics at the consumer's pinned commit. Install only
the packages the project needs. There is no shared application runtime.

| Need | Existing entry | Consumer-owned decisions |
| --- | --- | --- |
| Rust desktop app for macOS, Windows and Linux | [GPUI starter and crate](../gpui/README.md) | App identity, views, state, updates, diagnostics and distribution |
| Blood desktop app for Apple Silicon macOS and Linux | [Blood starter and desktop package](../blood/README.md) | Views, state, extra capabilities, updates, diagnostics and distribution |
| DriftEngine game for web, Windows, macOS, Linux, Android and iOS | [Game starter, runtime and packaging](../drift/README.md) | Gameplay, artwork, saves, permissions, store IDs, signing and distribution |
| Finder Quick Action registration, launcher, icon and installation | [`tools/macos-quick-action`](../tools/macos-quick-action/README.md) | Menu name, accepted file types, artwork, worker, prompts and conversion policy |
| Responsive sharing, SMS, email, native sharing and copying | `site-shell/share-bar-browser`, `site-shell/share-links-browser` | Public URL, referral rules, title, text, labels and brand styling |
| Retryable classic SDK loading | `site-shell/script-loader-browser` | URL, marker, SDK lookup, CSP and error copy |
| Async editor target identity | `admin-shell/editor-media` | Block/gallery models, attachment, selection tickets and mutation |
| Paired draft baseline recovery | `admin-shell/draft-recovery` | Revision format, snapshots, storage, conflicts and publication |
| Subprocess capture and teardown | `node-core/process` (Node only) | Executables, environment, byte/time budgets, streams, errors and process-group policy |
| Local publisher drain | `node-core/server-drain` (Node only) | Scheduling, HTTP routes, active work and host termination policy |
| Pre-Node runtime bootstrap | `node-core/bin/node-runtime.sh` (Bash) | Accepted version floors, search order and failure copy |
| Stable rendering and text scaling | `test-core/rendering` | Routes, viewport sizes, product markup and layout assertions |
| Field help and composite descriptions | `admin-shell/field-help-browser` | Localized explanations, labels and CSS |
| Admin fetch, tabs, dirty controls, navigation guard, Turnstile sizing | `admin-shell/api-client`, `tabs`, `dirty-controls`, `unsaved-changes`, `turnstile` (TypeScript declarations included) | Routes, CSRF token source, dirty state, confirmation text, storage availability, styling |
| Validate incoming request bodies | `worker-core/request-validation` | Body budget, schema, authorization, route response |
| Bound upstream response bytes or JSON | `worker-core/response-body` | Response budget and schema; upstream transport |
| App-local passkeys, independent sign-out and tab locking | [Worker Core](../packages/worker-core/README.md#independent-passkey-sessions) entries `passkey-session`, `passkey-d1` and `passkey-browser` | Verified identities, dedicated app origin and storage, approved enrollment, WebAuthn dependencies, UI, recovery and deployment |
| Hash text or bytes, compare text digests | `worker-core/crypto` | Encoding choice and authorization policy; synchronous empty-token rejection remains separate |
| Card statement names | `worker-core/card-statement` and `admin-shell/card-statement-browser` | Account key, title or store policy, copy, publication, frozen retry parameters and charging |
| Provider transport, headers and outbox state | `worker-core/provider-fetch`, `github`, `resend`, `email`, `outbox` | Credentials, delivery policy, records, retries and deployment |
| Reviewed issue delivery and optional versioned Markdown diagnostics | `desktop-core/github-issues`, `reviewed-report-group`, `github-issue-artifacts` | Reviewed fields, formatting, authentication, durable storage, adoption and deployment |
| Digest presentation | `digest-core` | Newsletter selection, templates, recipients and sending |
| Local Markdown links and ATX anchors | `test-core/documentation` (Node only) | File discovery, required guides, content checks, malformed-link and root-boundary policy |
| SQLite-backed D1 unit tests | `test-core/sqlite-d1` (injected SQLite connection) | Runtime, migrations, foreign keys, fixtures, connection lifetime and real D1 integration tests |
| Advisory semantic evaluation | `test-core/jev` | Candidate allowlists, render capture, requirements, calibration, credentials, spending caps, evidence storage and test gates |
| Immutable consumer pin assertions | `test-core/consumer-pin` (Node only) | Expected commit, exact versions, lockfile entries and rollback |
| Backup retention and readiness | `release-core/backup-planning`, `backup-receipts` (receipts: Node only) | Discovery, deletion, copying, encryption, acknowledgements and recovery |
| One bounded Notion request | `worker-core/notion` | Version, schemas, authorization, retry and error presentation |
| Lazy first-frame video posters | `site-shell/video-first-frame-poster-browser` | URL-base policy, media, global name, CSP and placement |
| Reliable npm audit evidence | `release-core/dependency-audit` (Node only) | Process adapter, directories, scopes, minimum severity and release decision |
| Static site foundations | `design-core`, `site-shell`, `build-core`, `media-core` | Jekyll wiring, layouts, content, routes and publishing |
| Captions, alignment and local product videos | `timed-text`, `product-video-core` | Models, media, transcript policy, app integration and output acceptance |
| Animated bars from CSV | [Standalone chart example](animated-charts-plan.md) | Source data, labels, styling, host tools and publication |

## Starting a project

Use the [tested minimal recipes](../examples/recipes/README.md) for a Worker/admin
preview, scheduled digest preview, or Jekyll site. Each installs only selected
packages, checks the exact staged gitlink and lockfile, and keeps deployment local
to the new consumer.

For a static site with a Worker, select design/site-shell foundations and only
the Worker/admin entries used by its routes. Keep Jekyll integration in the
separately versioned template repository; do not copy Pool's campaign or Store's
commerce model to obtain shared controls.

For a scheduled digest, combine digest presentation with Worker email and bounded
response helpers. Keep source ingestion, scheduling, recipients, templates and
delivery state in the project. Test database code may inject SQLite into the
optional adapter; do not bundle Node tooling into the Worker.

For a local media tool, begin with timed-text or product-video contracts as
appropriate. Retain native UI, model acquisition, process permissions, signing,
updater integration and live application acceptance in the app.

## Pin checks and upgrades

Use an explicit expected full commit and package-version map in a consumer test:

```js
import { assertConsumerPin } from '@dustwave/test-core/consumer-pin';

assertConsumerPin({
  root: process.cwd(),
  expectedCommit: reviewedCommit, // A literal full SHA recorded by the consumer.
  packages: reviewedPackageVersions, // Exact versions, never ranges or "latest".
  lockfiles: reviewedLockfileEntries
});
```

`lockfiles` is optional and contains `{ path, packages }` records; each `packages`
map uses the exact key under an npm lockfile's `packages` object and its expected
version. Linked file dependencies usually store the version at the link target
key, not the `node_modules` link record. Consumers that import source paths can
call the same helper directly from the pinned test-core source.

The assertion checks both the initialized checkout and **staged gitlink**. Stage
an intentional pointer update before running the test. It never initializes,
fetches, stages or advances a submodule. Check failures throw with the mismatched
contract. Follow [migration and rollback](consumer-adoption.md#migration-and-rollback-evidence)
for the full process; passing this assertion is not deployment evidence.

## Extraction boundary

The first reuse batch adds the Node Markdown engine and newsletter SQLite seam.
It does not centralize Python documentation tools, CI change classification,
Film's broader D1 surface, provider lifecycle policy or an entire new-project
generator. Those require their own consumer characterization before adoption.
