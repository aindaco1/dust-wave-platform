# AGENTS

This repository owns small, versioned, framework-neutral primitives shared by Dust Wave products.

`native/` is the separately scoped SwiftPM exception: local speech and Apple
Foundation Models adapters for macOS consumers. It owns no app, networking,
model installation, storage, or product formatting policy. See
`docs/adr/0004-native-speech-and-apple-generation.md`.

`support/` is a Foundation-only SwiftPM package for iOS/macOS reviewed-report transport, receipts and bounded crash projections. It owns no subscriber, storage, schema, endpoint or consent. Run `swift test --package-path support` for its changes.

`desktop/` provides signed macOS updates through Sparkle and a compatible diagnostics facade over `support/`. Product policy, report schemas, endpoints and GitHub delivery stay with consumers. See `desktop/README.md`. Run `swift test --package-path desktop` for its changes.

`qt/` is the CMake exception for bounded Qt report delivery and a small macOS Sparkle bridge. Keep product UI, report persistence and installation policy outside it. Run its CTest suite and the consumer's updater policy tests.

`gpui/` is a standalone Rust crate and starter for GPUI desktop consumers.
Keep product views, storage, update installation, reporting and releases in
the app. From `gpui/`, run `cargo test --locked --all-targets` and use
`node --test create.test.mjs` to verify the committed starter.

`blood/` is a standalone Blood workspace for native desktop apps. Keep the
shared package free of product state and service policy. Follow
`blood/README.md` for toolchain setup, workspace tests and the generated app check.

`drift/` is an isolated npm project for DriftEngine games. Keep rules, art,
store IDs and release authority in the consumer. From `drift/`, run `npm ci`,
`npm test`, `npm run build` and `node --test create.test.mjs` for the committed starter.

`packages/node-core/` is the Node-only exception for subprocess lifecycle, local
server drain and pre-Node shell bootstrap. Executable selection, environment,
version floors, error copy and deployment authority stay in consumers. Browser
and Worker packages must not import it.

## Boundaries

- Consumer repositories retain their domain models, storage, templates, routes, and deployment authority.
- Extract only code with characterization coverage in every current consumer.
- Exact duplicates move first. Near-duplicates require an injected policy or adapter and independent migration evidence.
- Never put consumer credentials, `.dev.vars`, environment-specific IDs, customer data, generated media, or product content here.
- A package release is immutable. Consumers pin a submodule commit and an exact package version.
- Each consumer must be able to roll back its submodule pointer independently.
- Native consumers pin the full Platform gitlink and retain their characterized
  exact FluidAudio version and Swift lockfile. Run `swift test --package-path native`
  for native changes; live synthetic Jev comparisons remain consumer-owned.

## Workflow

1. Add or preserve behavior-focused tests before moving code.
2. Keep public exports narrow and document failure semantics.
3. Run `npm test`.
4. Record consumer migration and rollback evidence in the consumer pull request.
5. Do not merge a breaking change until all affected consumers have a compatible release branch.

Use patched Node.js 22.23.4+, 24.22.1+, or 26.12.1+ on those supported major lines.
Prefer Web Platform APIs so Worker packages remain runtime-portable.
