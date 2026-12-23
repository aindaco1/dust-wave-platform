# DriftEngine games

Start with a playable three-lane game. Keep the [runtime](runtime.ts) in
Platform and replace the example in your own repository. [DriftEngine](https://driftengine.dev/)
provides the renderer, fixed-step loop, device input and
[packager](https://driftengine.dev/docs/systems/packaging).

## Start a game

Use Git and a [supported Node version](../README.md). From the Platform root,
pick a new directory under an existing parent. Use lowercase letters, digits
and single hyphens.

```sh
npm run drift:new -- ../star-run
cd ../star-run
npm ci
npm run dev
```

Open the local URL Vite prints. To preview without generating a project, use
`cd drift` in Platform and run the last two commands there.

Collect seven stars and avoid the red gates. Enter, Space or the bottom face
button starts or resumes a flight. Steer with A/D, the arrow keys, the D-pad,
the left stick or by tapping either half of the canvas. Escape, P and the
controller Start button toggle pause during play. Losing focus pauses a run.

## Replace the example

- Edit [src/round.ts](src/round.ts) and [its tests](test/round.test.mjs) first.
  The simulation uses fixed ticks and serializable state. It can run in Node
  without a display.
- [src/game.ts](src/game.ts) exports `mount(canvas)` for every target.
  [src/scene.ts](src/scene.ts) builds reusable meshes once and renders the
  state. Keep browser markup in [src/main.ts](src/main.ts). The native Linux
  host only provides a canvas, so the ship also shows collected stars as lights.
- `runGame(canvas, create)` selects WebGPU with WebGL2 fallback where available,
  caps pixel density, resizes the renderer and passes actions to your game.
  Implement `act`, `step` and `draw`. The returned handle exposes the backend,
  `send` and `dispose`. Dispose before replacing a game. Startup errors reject
  the promise and the web entry displays a fallback message.
- Set your own permanent ID, title, publisher and icon in `drift.package.json`
  before distribution. Update the page title in `index.html`. The generated
  `dev.example` ID is for development. The app owns saves, services, permissions,
  art, signing, store accounts and releases. Android starts with no requested
  permissions or cleartext traffic. No telemetry or network service is required.

## Build and package

Run `npm run check` in a generated game to verify pins, run the tests, type-check
and build. `npm run doctor` reports host requirements and signing plans.
`npm run desktop` previews the Electron shell. Package one target at a time.

```sh
npm run build
npm run package -- mac-arm64
```

The web build goes to `dist/` with relative asset paths. Serve it over HTTPS or
localhost. Each package command rebuilds the web files and writes under
`out/<target>/`. The underlying packager rejects unsupported build hosts.

| Target | Build host | Result |
| --- | --- | --- |
| Web | Any supported Node host | Static files for WebGPU or WebGL2 |
| `win-x64` | Windows x64 | Windows desktop installer |
| `mac-arm64`, `mac-x64` | macOS, or Linux with the upstream cross-signing tools | Apple Silicon or Intel desktop archive |
| `linux-x64` | Linux x64 | Electron AppImage and tarball |
| `native-linux-x64` | Linux x64 with tar and Node 22.23.4+ on the 22.x line | Node, SDL and Dawn tarball. Requires WebGPU |
| `android` | JDK 21, Android SDK 35 and Gradle 8.9 | APK |
| `ios` | macOS with Xcode, iOS SDK and XcodeGen | Xcode project, archive and IPA |

The native Linux packager bundles the Node executable used for the build.
Use the CI version (22.23.4) for that target. The pinned Dawn binding
[crashes during initialization on Node 24](https://github.com/kmamal/gpu/issues/8).

For mobile toolchains run `npx drift-package bootstrap --target=ios` or
`npx drift-package bootstrap --target=android` as needed. Review the
[Android setup](https://github.com/drftrun/driftengine/tree/main/packages/package)
first. Bootstrapping a new SDK accepts its licences. Point `JAVA_HOME` at a
JDK's actual home and `ANDROID_HOME` at an existing SDK to reuse them.
On macOS a Temurin bundle's Java home ends in `Contents/Home`. Keep signing
keys outside Git. Test on the target device before release.

### Steam

Set your own `steam.appId` and install an exact version of `steamworks.js`
in the game if using Steam services. Package the desktop target first, then
run `npm run steam -- linux-x64 <depot-id>` with the corresponding numeric
depot ID. The command writes VDF files beside the build, leaves the live
branch empty and never uploads. Native Linux can be distributed through
Steam but lacks the Electron shell's Steam integration.

## Pinning and verification

The generator refuses existing directories. It stages the local committed
Platform HEAD as a submodule at `shared/dust-wave-platform` and uses the
canonical remote. Make that commit available remotely before sharing.
Commit the gitlink, `.gitmodules`, `platform-desktop.json`, source, manifests
and lockfile together. Restore a checkout with `git submodule update --init`
and `npm ci`. Revert that consumer's upgrade commit to roll back, then restore
and rerun `npm run check`.

Core 4.28.0 and the matching packager/native-host pair 4.25.0 have independent
release schedules. The lockfile and overrides keep their build dependencies
pinned. The project-local `.npmrc` skips dependency install scripts. The
packager fetches Electron on demand. [targets.mjs](targets.mjs) verifies the
Linux x64 Dawn and SDL archives before extraction because the original install
scripts require an older tar API. Review the checksums when upgrading.

In Platform, run `npm ci`, `npm test`, `npm run build` and
`node --test create.test.mjs` from this directory. The last command builds a
fresh consumer from the **committed** checkout. The [CI matrix](../.github/workflows/drift.yml)
also builds all seven package targets without publishing. On Linux it starts
the packaged native game in a virtual display and checks for the first frame.
