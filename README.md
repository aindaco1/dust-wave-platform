# Dust Wave Platform

Versioned, framework-neutral primitives shared by [Dust Wave](https://dustwave.xyz), [The Pool](https://github.com/aindaco1/pool), [Store](https://github.com/aindaco1/store), and the first-party podcast platform.

This is intentionally a small monorepo, not a shared application runtime. Pool, Store, the Dust Wave site, and Podcast retain separate deployments, data, sessions, secrets, and business rules.

## Boundaries

Packages are added only when consumer characterization tests prove a stable
boundary. Exact duplicates move first; near-duplicates require injected policy
or adapters and independent migration evidence. Consumers retain domain models,
storage, templates, routes, credentials, content, and deployment authority.

Each consumer pins a Platform submodule commit and exact package versions.
Package releases are immutable; consumers upgrade and roll back independently.
See the [consumer adoption guide](docs/consumer-adoption.md) for the migration
workflow and recorded adoption snapshot, and [AGENTS.md](AGENTS.md) for the
repository contribution rules.

## Packages

| Package | Purpose and reference | Version |
|---|---|---|
| `@dustwave/document-core` | [Bounded CSV rows and local PDF page selection](packages/document-core/README.md) | `0.2.0`|
| `@dustwave/form-core` | [Localized form contracts and validation](packages/form-core/README.md) | `0.1.0`|
| `@dustwave/digest-core` | [Responsive digest HTML presentation and escaping](packages/digest-core/README.md) | `0.1.0`|
| `@dustwave/coupon-core` | [Coupon codes and cent-rounded discounts](packages/coupon-core/README.md) | `0.1.0`|
| `@dustwave/inventory-core` | [Inventory snapshots, counts, and expiring reservations](packages/inventory-core/README.md) | `0.1.0`|
| `@dustwave/worker-core` | [Worker HTTP, security, providers, sessions, logging, and outbox mechanics](packages/worker-core/README.md) | `0.24.0`|
| `@dustwave/shipping-core` | [Shipping profiles, quotes, USPS transport, and country data](packages/shipping-core/README.md) | `0.2.1`|
| `@dustwave/admin-shell` | [Admin clients, appearance controls, field help, setup cards, editors and share assets](packages/admin-shell/README.md) | `0.26.0`|
| `@dustwave/tax-core` | [Destination normalization, manual calculation, and provider transport](packages/tax-core/README.md) | `0.4.1`|
| `@dustwave/test-core` | [Browser test helpers and advisory evaluation](packages/test-core/README.md) | `0.9.0`|
| `@dustwave/design-core` | [Compile-time Sass foundations, forms, layout, and components](packages/design-core/README.md) | `0.3.1`|
| `@dustwave/site-shell` | [Classic browser navigation, sharing, announcements, forms, and cart display](packages/site-shell/README.md) | `0.11.0`|
| `@dustwave/node-core` | [Node process lifecycle, server drain and runtime bootstrap](packages/node-core/README.md) | `0.1.0`|
| `@dustwave/build-core` | [Generated asset minification and offline posters](packages/build-core/README.md) | `0.3.0`|
| `@dustwave/desktop-core` | [Reviewed report transport, serialized relay, issue artifacts and Tauri progress](packages/desktop-core/README.md) | `0.3.1`|
| `@dustwave/release-core` | [Release normalization, integrity, provider, and accessibility evidence](packages/release-core/README.md) | `0.7.2`|
| `@dustwave/media-core` | [Site-media paths/catalogs and audio processor contracts](packages/media-core/README.md) | `0.7.1`|
| `@dustwave/product-video-core` | [Local declarative capture and alpha-video rendering](packages/product-video-core/README.md) | `0.1.0`|
| `@dustwave/timed-text` | [Transcription, alignment, confidence, editorial, presentation, and chapters](packages/timed-text/README.md) | `0.12.0`|

## Design references

Run `npm run design:references` to open the offline design library. Search by
project type or visual style, open a guide, and use **+** to collect references
in a Markdown project brief. For terminal use, try
`npm run design:references -- search editorial` or
`npm run design:references -- --help`.

The optional `@dustwave/design-references` module lives in a sibling checkout
named `dust-wave-design-references`. Set `DUSTWAVE_DESIGN_REFERENCES` to its
directory when using a different layout. The catalog and captured media belong
to this development tool and stay outside consumer builds.

## Desktop and display tooling

Run `npm run drift:new -- ../star-run` for a playable [DriftEngine game](drift/README.md)
on the web, desktop, Android and iOS. The game module (0.1.0) shares one
fixed-step loop, keyboard, controller and touch input, and packaging commands
for all seven Drift targets and Steam depot preparation.

Run `npm run blood:new -- ../field-notes` to start a native desktop app for
Apple Silicon macOS or Linux. The [Blood module](blood/README.md) (0.1.0)
pins the pre-alpha toolchain and UI dependencies and includes a tested
window, an appearance switch and update progress.

Run `npm run gpui:new -- ../field-notes` to start a Rust desktop app for macOS,
Windows and Linux. The [GPUI module](gpui/README.md) (0.1.0) provides native
window setup, keyboard navigation, accessible buttons and update progress.
The new app owns its views, data and releases.

The [Finder Quick Action builder](tools/macos-quick-action/README.md) (0.1.0)
creates a ready-to-copy Automator workflow from a small manifest, an icon
and a consumer-owned worker.

[`support/`](support/README.md) shares Foundation-only reviewed-report primitives for iOS 17+ and macOS 13+. [`qt/`](qt/README.md) provides bounded Qt report delivery and a Sparkle bridge.

[`desktop/`](desktop/README.md) shares signed Sparkle updates and reviewed diagnostic transport for macOS 13+ consumers, independently of the speech package. [`tools/macos-display`](tools/macos-display/README.md) is separately GPL-3.0 licensed, test-only display tooling; never bundle it in an app.

## Development

The separately scoped [native Swift package](native/README.md) shares local
speech and Apple generation mechanics across Record, CutNotes, Auto Subtitle,
and Podcast Visualizer. Product policies, data, model installation, and releases
stay with each app. Native consumers use exact gitlinks; they add no dependency
to the Node/Worker packages. See [ADR 0004](docs/adr/0004-native-speech-and-apple-generation.md).

Use a patched supported Node.js line: 22.23.4+, 24.22.1+, or 26.12.1+.
CI pins 22.23.4 and 24.22.1. See the [runtime trust boundary](docs/security-runtime-trust.md)
for bundled runtimes and the October 2026 eMudhra response. From the repository root:

```bash
npm ci
npm run check
```

The check runs the secret scan, locked dependency audit, and unit suite. No
secrets are required. See the [development guide](docs/development.md) for
individual checks and consumer secret-audit adapters.

## Documentation

- [Documentation index](docs/README.md): guides, architecture decisions, and document ownership.
- [Consumer adoption](docs/consumer-adoption.md): pinning, migration, rollback, and recorded release evidence.
- [Reuse review status](docs/reuse-review.md): completed batches, remaining candidates and the deferred native macOS roadmap.
- [Changelog](CHANGELOG.md): Platform release history.
- [License](LICENSE): MIT terms.
