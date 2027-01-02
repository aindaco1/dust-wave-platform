# Dust Wave Platform

Versioned, framework-neutral primitives shared by [Dust Wave](https://dustwave.xyz), [The Pool](https://github.com/aindaco1/pool), [Store](https://github.com/aindaco1/store), and the first-party podcast platform.

Use the [capability guide](docs/capabilities.md) to find a module by task.
Browse the [workspace packages](#packages), try a [standalone example](#examples)
or choose a [desktop or game starter](#desktop-and-game-starters).
Each product keeps its own runtime, deployment, data, sessions, secrets and business rules.

## Boundaries

Packages are added only when consumer characterization tests prove a stable
boundary. Exact duplicates move first. Near-duplicates require injected policy
or adapters and independent migration evidence. Consumers retain domain models,
storage, templates, routes, credentials, content, and deployment authority.

Each consumer pins a Platform submodule commit and exact package versions.
Package releases are immutable. Consumers upgrade and roll back independently.
See the [consumer adoption guide](docs/consumer-adoption.md) for the migration
workflow and recorded adoption snapshot, and [AGENTS.md](AGENTS.md) for the
repository contribution rules.

## Examples

**Animated data visualizations.** Use the [animated chart guide](docs/animated-charts-plan.md)
to turn a two-column CSV into an eight-second bar chart video (WebM), a PNG
still and a verification report. The [renderer](examples/animated-chart/render.mjs)
runs outside Platform with Sharp, FFmpeg and FFprobe. Omit the CSV argument
to try the [sample data](examples/animated-chart/sample.csv). No chart.video
account or API is needed.

**New projects.** Follow the [recipe setup and pin checks](examples/recipes/README.md)
to try a [Worker with an admin client](examples/recipes/worker-admin/),
a [scheduled digest preview](examples/recipes/scheduled-digest/) or a
[Jekyll site](examples/recipes/jekyll-site/). Copy only the recipe you need.

## Packages

| Package | Purpose and reference | Version |
|---|---|---|
| `@dustwave/admin-shell` | [Admin clients, appearance controls, field help, card statement previews, setup cards, editors and share assets](packages/admin-shell/README.md) | `0.35.0`|
| `@dustwave/build-core` | [Generated asset minification and offline posters](packages/build-core/README.md) | `0.3.0`|
| `@dustwave/coupon-core` | [Coupon codes and discounts rounded to currency minor units](packages/coupon-core/README.md) | `0.1.0`|
| `@dustwave/design-core` | [Compile-time Sass foundations, forms, layout, and components](packages/design-core/README.md) | `0.4.0`|
| `@dustwave/desktop-core` | [Reviewed report transport, serialized relay, issue artifacts and Tauri progress](packages/desktop-core/README.md) | `0.3.1`|
| `@dustwave/digest-core` | [Responsive digest HTML presentation and escaping](packages/digest-core/README.md) | `0.1.0`|
| `@dustwave/document-core` | [Bounded CSV rows and local PDF page selection](packages/document-core/README.md) | `0.2.0`|
| `@dustwave/form-core` | [Localized form definitions, public projections and answer validation](packages/form-core/README.md) | `0.2.0`|
| `@dustwave/inventory-core` | [Inventory snapshots, counts, and expiring reservations](packages/inventory-core/README.md) | `0.1.0`|
| `@dustwave/media-core` | [Media catalogs, image dimensions, audio contracts and frame hash normalization](packages/media-core/README.md) | `0.7.1`|
| `@dustwave/node-core` | [Node process lifecycle, server drain and runtime bootstrap](packages/node-core/README.md) | `0.1.0`|
| `@dustwave/product-video-core` | [Local walkthrough capture and alpha video rendering from PNG frames](packages/product-video-core/README.md) | `0.1.0`|
| `@dustwave/release-core` | [Artifact integrity, backup planning, updater manifests and release evidence](packages/release-core/README.md) | `0.7.2`|
| `@dustwave/shipping-core` | [Shipping profiles, quotes, USPS transport, and country data](packages/shipping-core/README.md) | `0.2.1`|
| `@dustwave/site-shell` | [Classic browser navigation, sharing, announcements, forms, and cart display](packages/site-shell/README.md) | `0.11.0`|
| `@dustwave/tax-core` | [Address checks, tax calculations, reviewed ZIP rates and provider transport](packages/tax-core/README.md) | `0.6.0`|
| `@dustwave/test-core` | [Browser checks, documentation links, D1 fixtures, pin checks and advisory evaluation](packages/test-core/README.md) | `0.9.0`|
| `@dustwave/timed-text` | [Transcript alignment, confidence, revisions, caption metrics and chapters](packages/timed-text/README.md) | `0.12.0`|
| `@dustwave/worker-core` | [Worker HTTP, security, providers, card statements, sessions, passkeys, logging, and outbox mechanics](packages/worker-core/README.md) | `0.30.0`|

## Desktop and game starters

From the Platform root, choose a new destination for the generated project.

Run `npm run drift:new -- ../star-run` for a playable [DriftEngine game](drift/README.md)
on the web, desktop, Android and iOS. The `@dustwave/drift` module (0.1.0) shares one
fixed-step loop, keyboard, controller and touch input, and packaging commands
for all seven Drift targets and Steam depot preparation.

Run `npm run blood:new -- ../field-notes` to start a native desktop app for
Apple Silicon macOS or Linux. The [Blood starter](blood/README.md) (0.1.0)
pins the pre-alpha toolchain and UI dependencies. Its [desktop package](blood/desktop/)
provides window setup and update progress. The example app adds an appearance switch.

Run `npm run gpui:new -- ../field-notes` to start a Rust desktop app for macOS,
Windows and Linux. The [GPUI crate](gpui/README.md) (`dustwave-gpui` 0.1.0) provides native
window setup, keyboard navigation, accessible buttons and update progress.
The new app owns its views, data and releases.

## Native libraries

| Module | Use it for |
| --- | --- |
| [`native/`](native/README.md) | Parakeet configuration and local transcription with `DustWaveSpeechCore` and `DustWaveSpeech` on macOS 15+. `DustWaveAppleIntelligence` provides Apple Foundation Models on macOS 26+. |
| [`support/`](support/README.md) | `DustWaveSupport` provides Foundation-only reviewed report delivery, receipts and crash projections on iOS 17+ and macOS 13+. |
| [`desktop/`](desktop/README.md) | On macOS 13+, `DustWaveUpdatePolicy` controls launch checks and `DustWaveUpdates` integrates Sparkle. `DustWaveDiagnostics` extends Support with macOS incident reporting. |
| [`qt/`](qt/README.md) | `DustWaveQtSupport` handles reviewed Qt reports. `DustWaveQtUpdates` bridges Sparkle on macOS. |

These modules use exact Platform gitlinks and add no dependencies to browser
or Worker packages. Apps own policy, data, model installation and release
decisions. See the [native speech decision](docs/adr/0004-native-speech-and-apple-generation.md)
and [desktop adoption guide](docs/desktop-adoption.md).

## Design references

Run `npm run design:references` to open the offline design library. Search by
project type or visual style, open a guide, and use **+** to collect references
in a Markdown project brief. For terminal use, try
`npm run design:references -- search editorial` or
`npm run design:references -- --help`.

The [launcher](tools/design-references.mjs) looks for the optional
`@dustwave/design-references` module in a sibling checkout
named `dust-wave-design-references`. Set `DUSTWAVE_DESIGN_REFERENCES` to its
directory when using a different layout. The catalog and captured media belong
to this development tool and stay outside consumer builds.

## Desktop and display tooling

- The [Finder Quick Action builder](tools/macos-quick-action/README.md) (0.1.0)
  creates an Automator workflow from a manifest, an icon and a consumer-owned worker.
- The [macOS display fixture](tools/macos-display/README.md) creates temporary
  virtual displays for tests. It is separately GPL-3.0 licensed. Never bundle it in an app.
- The [Common Voice benchmark](tools/common-voice/README.md) compares local
  English and Spanish speech recognition with optional Auto Subtitle language
  repair. Supply authorized samples and keep them outside the repository.

## Maintenance tools

- [Audit consumer pins](docs/consumer-adoption.md#read-only-audit) to compare
  package versions and gitlinks without changing any checkout.
- [Review tax data](packages/tax-core/refresh/README.md) to build and validate
  candidate state rate tables before release.
- [Verify recovery archives](docs/recovery-archive-verification.md) to check
  a snapshot without restoring it. Capture and publication are separate operations.

## Development

Use a patched Node.js release on a supported line (22.23.4+, 24.22.1+ or 26.12.1+).
CI pins 22.23.4 and 24.22.1. See the [runtime trust boundary](docs/security-runtime-trust.md)
for bundled runtimes and the October 2026 eMudhra response. Run these checks from the repository root.

```bash
npm ci
npm run check
```

The check runs the secret scan, locked dependency audit, and unit suite. No
secrets are required. See the [development guide](docs/development.md) for
individual checks and consumer secret-audit adapters.

## Documentation

- [Documentation index](docs/README.md) lists guides, architecture decisions and document ownership.
- [Consumer adoption](docs/consumer-adoption.md) covers pinning, migration, rollback and release evidence.
- [Reuse review status](docs/reuse-review.md) tracks completed batches, remaining candidates and the deferred native macOS roadmap.
- [Changelog](CHANGELOG.md) records Platform releases.
- [MIT license](LICENSE)
