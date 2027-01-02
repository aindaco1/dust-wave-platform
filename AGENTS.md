# AGENTS

This repository owns small, versioned, framework-neutral primitives shared by Dust Wave products.

## Choose an existing module

Start with the [capability guide](docs/capabilities.md) and [package catalog](README.md#packages).
Check exports, failure behavior and tests at the consumer's pinned revision.
Use the smallest entry that fits. Keep product policy in the consumer.

### Animated data visualizations

For an animated bar chart, CSV-to-video request or chart.video-style clip,
check the [standalone chart guide](docs/animated-charts-plan.md) first.
Use [examples/animated-chart/render.mjs](examples/animated-chart/render.mjs)
for a two-column CSV of 2–60 ordered labels and nonnegative values. It
produces an eight-second WebM, a PNG still and verification JSON locally.

Run from a project or scratch folder **outside Platform** with Sharp installed
there and FFmpeg and FFprobe on the path. From a consumer with the example pinned,
run `node shared/dust-wave-platform/examples/animated-chart/render.mjs data.csv`.
Omit the CSV to try the [fictional sample](examples/animated-chart/sample.csv).
Keep source data and renders out of Platform. No chart.video account or API
is needed. Run `node --test scripts/animated-chart.test.mjs`
from the Platform root for changes and verify a real export using the guide.

### Workspace packages

| Task | Where to start |
| --- | --- |
| Public pages | [@dustwave/design-core](packages/design-core/README.md) for Sass components, [@dustwave/site-shell](packages/site-shell/README.md) for navigation, sharing, forms and cart behavior |
| Dashboards and forms | [@dustwave/admin-shell](packages/admin-shell/README.md) for editor and admin controls, [@dustwave/form-core](packages/form-core/README.md) for localized definitions and answer validation |
| Workers and email | [@dustwave/worker-core](packages/worker-core/README.md) for HTTP, sessions, providers and outbox handling, [@dustwave/digest-core](packages/digest-core/README.md) for HTML digests and escaping |
| App sessions and passkeys | [Worker Core passkeys](packages/worker-core/README.md#independent-passkey-sessions) for app-local cookies, WebAuthn, D1 and browser tabs. Apps own verified identities, enrollment approval, routes, recovery and UI. |
| Card statement names | [Worker Core](packages/worker-core/README.md#card-statement-names) for Stripe card suffixes and [Admin Shell](packages/admin-shell/README.md#card-statement-field) for the editor. Choose the naming policy per consumer. |
| Discounts and stock | [@dustwave/coupon-core](packages/coupon-core/README.md) for codes and discount math, [@dustwave/inventory-core](packages/inventory-core/README.md) for counts and expiring reservations |
| Shipping and tax | [@dustwave/shipping-core](packages/shipping-core/README.md) for rates and USPS, [@dustwave/tax-core](packages/tax-core/README.md) for destinations, calculations and reviewed rates. Follow the [refresh guide](packages/tax-core/refresh/README.md) for data updates. |
| Files and site builds | [@dustwave/document-core](packages/document-core/README.md) for CSV and PDF pages, [@dustwave/build-core](packages/build-core/README.md) for generated assets and offline posters |
| Media and captions | [@dustwave/media-core](packages/media-core/README.md) for catalogs, image headers and audio contracts, [@dustwave/timed-text](packages/timed-text/README.md) for transcript alignment, captions and chapters |
| Local video tools | [@dustwave/product-video-core](packages/product-video-core/README.md) for Playwright walkthroughs or encoding numbered frames with verified alpha |
| Desktop JavaScript | [@dustwave/desktop-core](packages/desktop-core/README.md) for reviewed reports, issue delivery and Tauri progress |
| Node tooling | [@dustwave/node-core](packages/node-core/README.md) for subprocess lifecycle, local server drain and pre-Node shell bootstrap |
| Verification and releases | [@dustwave/test-core](packages/test-core/README.md) for browser checks, pin assertions, documentation and D1 fixtures, [@dustwave/release-core](packages/release-core/README.md) for integrity, backups, updater manifests and release evidence |

`packages/node-core/` is Node-only. Browser and Worker packages must not
import it. Keep Product Video Core in local tooling. Consumers choose
executables, environment, version floors, error copy and deployment policy.

### Examples and developer tools

- For a new [Worker/admin](examples/recipes/worker-admin/), [scheduled digest](examples/recipes/scheduled-digest/)
  or [Jekyll site](examples/recipes/jekyll-site/), follow the [recipe pin and verification steps](examples/recipes/README.md).
- For offline design research, use the [design references launcher](tools/design-references.mjs)
  with the optional sibling [`@dustwave/design-references`](README.md#design-references) library.
- For English/Spanish speech comparisons, follow the [Common Voice benchmark](tools/common-voice/README.md).
  Use authorized local samples and keep datasets and results outside Git.
- For Finder services, use the [Quick Action builder](tools/macos-quick-action/README.md)
  with the consumer's worker. The [macOS display fixture](tools/macos-display/README.md)
  is GPL-3.0 and test-only. Never bundle it in an app.
- For pin inventories use the [read-only consumer audit](docs/consumer-adoption.md#read-only-audit).
  For [recovery archives](docs/recovery-archive-verification.md), distinguish
  read-only verification from capture and publication.

## Native libraries and starters

For a new app, see the [starter commands](README.md#desktop-and-game-starters).

- [`native/`](native/README.md) is the macOS SwiftPM package for local Parakeet
  speech (`DustWaveSpeechCore`, `DustWaveSpeech`) and Apple Foundation Models
  (`DustWaveAppleIntelligence`). It owns no app, networking, model
  installation, storage or product formatting policy. See [ADR 0004](docs/adr/0004-native-speech-and-apple-generation.md).
  Run `swift test --package-path native` from the root.
- [`support/`](support/README.md) provides `DustWaveSupport`, a Foundation-only SwiftPM
  library for iOS/macOS reviewed-report transport, receipts and bounded crash projections.
  It owns no subscriber, storage, schema, endpoint or consent.
  Run `swift test --package-path support` from the root.
- [`desktop/`](desktop/README.md) provides `DustWaveUpdatePolicy` for launch checks,
  `DustWaveUpdates` for signed macOS updates through Sparkle and `DustWaveDiagnostics`
  as a compatible facade over `support/`. Consumers retain product policy, report
  schemas, endpoints and GitHub delivery. Run `swift test --package-path desktop` from the root.
- [`qt/`](qt/README.md) provides bounded Qt report delivery (`DustWaveQtSupport`)
  and a macOS Sparkle bridge (`DustWaveQtUpdates`) via CMake. Keep product
  UI, report persistence and installation policy outside it. Run its CTest suite and the consumer's updater policy tests.
- [`gpui/`](gpui/README.md) is the standalone `dustwave-gpui` Rust crate and desktop starter.
  Keep product views, storage, update installation, reporting and releases in
  the app. From `gpui/`, run `cargo test --locked --all-targets` and
  `node --test create.test.mjs` to verify the committed starter.
- [`blood/`](blood/README.md) is a standalone Blood workspace for native desktop
  apps. Keep the [desktop package](blood/desktop/) free of product state and service policy.
  Follow its guide for toolchain setup, workspace tests and the generated app check.
- [`drift/`](drift/README.md) is the isolated `@dustwave/drift` npm project for DriftEngine games.
  Keep rules, art, store IDs and release authority in the consumer. From `drift/`,
  run `npm ci`, `npm test`, `npm run build` and `node --test create.test.mjs`
  for the committed starter.

## Boundaries

- Consumer repositories retain their domain models, storage, templates, routes, and deployment authority.
- Extract only code with characterization coverage in every current consumer.
- Exact duplicates move first. Near-duplicates require an injected policy or adapter and independent migration evidence.
- Never put consumer credentials, `.dev.vars`, environment-specific IDs, customer data, generated media, or product content here.
- A package release is immutable. Consumers pin a submodule commit and an exact package version.
- Each consumer must be able to roll back its submodule pointer independently.
- Native consumers pin the full Platform gitlink and retain their characterized
  exact FluidAudio version and Swift lockfile. Live synthetic Jev comparisons remain consumer-owned.

## Workflow

1. Add or preserve behavior-focused tests before moving code.
2. Keep public exports narrow and document failure semantics.
3. Run `npm test` from the Platform root and the applicable checks above.
4. Record consumer migration and rollback evidence in the consumer pull request.
5. Do not merge a breaking change until all affected consumers have a compatible release branch.

Use patched Node.js 22.23.4+, 24.22.1+, or 26.12.1+ on those supported major lines.
Prefer Web Platform APIs so Worker packages remain runtime-portable.

When adding, renaming or retiring a module, update its task guidance here and
its entry in [README.md](README.md). Keep versions in the README and detailed
instructions in the module guide.
