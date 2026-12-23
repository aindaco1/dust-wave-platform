# GPUI desktop apps

Build a Rust app for macOS, Windows or Linux from one [tested starter](examples/starter.rs).
The reusable crate handles desktop mechanics. Edit the copy of `src/main.rs`
in your app to replace the example with your own views and state.

## Start an app

Install Git, [rustup](https://rustup.rs/) and the [native build tools for GPUI](https://gpui.rs/docs/installation/).
Use a supported Node version from the [Platform README](../README.md) for setup
and pin checks. The application runs without Node or a webview.

- **macOS** uses Xcode and Metal. The crate enables runtime shader compilation
  so builds can run without the separate Metal compiler component.
- **Windows** uses the [MSVC toolchain and Windows SDK](https://gpui.rs/docs/platforms/windows/).
  Use a Developer PowerShell. Release builds need the SDK shader compiler.
- **Linux** enables both [Wayland and X11](https://gpui.rs/docs/platforms/linux/).
  Install the system libraries, a graphics driver and a system font such as
  DejaVu Sans. The [CI job](../.github/workflows/gpui.yml) lists Ubuntu packages.

From the Platform root, choose a new sibling directory with a lowercase,
hyphenated name and an existing parent directory.

```sh
npm run gpui:new -- ../field-notes
cd ../field-notes
cargo run --locked
```

Use Tab or Shift-Tab to move between System, Light and Dark. Press Enter or
Space to choose one. The selection lasts for this session. The app uses
the directory name as its initial desktop ID. Set your own stable identifier
and display name in `desktop()` before distribution.

For a preview without creating a project, run these commands from Platform.

```sh
cd gpui
cargo run --locked --example starter
```

## What gets created

The command initializes a new Git repository, clones the local committed
Platform HEAD into `shared/dust-wave-platform`, stages the gitlink and
`.gitmodules`, and checks them against `platform-desktop.json`. Local edits
are excluded. The submodule uses the standard Platform GitHub URL. Make sure
that remote has the pinned commit before sharing an app with another machine.
The command creates no commits and makes no pushes.

The generator derives exact Rust dependency versions from the pinned crate
and seeds the app's lock from the tested Cargo lockfile. Rustup and Cargo
may download tools and dependencies on first use. Existing destinations are
refused. A failed setup can leave a partial new directory for inspection.

## Shared API

- `Desktop::new(title, app_id).run(MyView::new)` starts a resizable native
  window and exits on last close. The default size is 960 × 640 logical pixels,
  with a 480 × 320 minimum. Change `size` and `minimum_size` before launch.
  The initial window fits the visible primary display when GPUI reports one.
  Pass the returned exit code through `main`. Window-open errors go to stderr
  and request shutdown. Linux without a graphical session exits with failure.
- For a custom lifecycle, call `Desktop::configure(cx)` once in your GPUI launch
  callback. It sets app identity, binds Command-Q on macOS or Ctrl-Q elsewhere,
  installs the Quit menu where supported, and returns editable `WindowOptions`.
  Handle the exported `Quit` action and native close requests in your app if
  work needs saving. Set any custom menus after configuration.
- `root(&focus)` provides a main landmark and scoped Tab navigation. Focus
  that handle once on view creation. `button(id, label)` uses one label for
  display and accessibility and one `.on_click(...)` for pointer, Enter,
  Space and assistive activation. Use stable IDs, a visible focus style,
  and the appropriate state for your control.
- `UpdateProgress::new(content_length)` mirrors the byte accounting used by
  [Tauri consumers](../packages/desktop-core/README.md). Call `advance(chunk_bytes)`
  for each chunk. A missing or zero total gives `None` from `percentage()`.
  Known percentages round down and cap at 100. Start a fresh value per retry.
  Reaching 100% never proves completion or authorizes installation.

The starter performs no update checks, reporting, persistence or network
requests. Keep signing, feeds, download verification, installation consent,
diagnostic review and delivery in the consumer. Existing release and relay
tooling stays separate. See [desktop adoption](../docs/desktop-adoption.md).

## Check an app and roll back

From the new app's root, run the pin check, behavioral tests and a debug
launch. The smoke flag renders a frame, prints a confirmation and closes.
It requires a graphical session and is omitted from release builds.

```sh
node shared/dust-wave-platform/scripts/check-desktop-consumer.mjs
cargo test --locked
cargo run --locked -- --smoke-test
```

Commit the gitlink, contract, Cargo manifest and lock, Rust toolchain, source
and tests together. On upgrade, record both full commits, run these checks
and the app's own release gates, and capture results in its PR. Revert the
consumer upgrade commit and run `git submodule update --init` to roll back.
No other consumer needs to change.

## Check Platform

Run `npm test` at the repository root. In `gpui/`, run the following checks.
The last one creates, tests and builds a temporary app from **committed HEAD**
and proves that drifted pins and existing destinations are rejected.

```sh
cargo fmt --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked --all-targets
node --test create.test.mjs
```
