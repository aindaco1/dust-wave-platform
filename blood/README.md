# Blood desktop apps

Create a native desktop app for Apple Silicon macOS or Linux with the
[Blood language](https://blood-lang.org/) and its [UI toolkit](https://github.com/anomalyco/blood/tree/v0.0.20/pkg/ui).
The [starter](app/main.blood) belongs to your app. The [desktop package](desktop/)
stays in the pinned Platform submodule.

## Start an app

Use Git, a [supported Node version](../README.md) and [Blood 0.0.20](https://github.com/anomalyco/blood/releases/tag/v0.0.20).
Put the compiler on your PATH. With Blood's installer, use
`export PATH="$HOME/.blood/bin:$PATH"`. Node is only needed for setup and pin checks.

- **macOS** needs Apple Silicon, Xcode with Clang and a Metal-capable display.
  Blood targets macOS 15 or newer by default.
- **Linux** needs Clang 19+, Vulkan, a Wayland or X11 session, a system font
  and [wgpu-native v29.0.1.1](https://github.com/gfx-rs/wgpu-native/releases/tag/v29.0.1.1)
  headers and shared library in `/usr/local`. The [CI workflow](../.github/workflows/blood.yml)
  lists the Ubuntu libraries and installation commands for x86-64.
  For ARM64 choose the aarch64 wgpu archive and arm64 compiler.

From the Platform root, choose a new directory in an existing parent.
Use lowercase letters, digits and single hyphens.

```sh
npm run blood:new -- ../field-notes
cd ../field-notes
# Linux only, once per shell
if [ "$(uname -s)" = Linux ]; then export BLOOD_CC="$PWD/shared/dust-wave-platform/blood/linux-cc"; fi
blood pkg fetch
blood run
```

Tab focuses **Dark mode**. Press Space or Enter to change the appearance for
the session. Quit with Command-Q on macOS or Ctrl-Q on Linux. To preview
the example in Platform, start in `blood/`, use `$PWD/linux-cc` for Linux,
then run the same fetch and run commands.

Blood is pre-alpha. This starter targets desktop windows. The upstream
[Windows bootstrap](https://github.com/anomalyco/blood/blob/v0.0.20/docs/windows-bootstrap.md)
is experimental and requires building the compiler from source. A browser
build needs a separate web host. Check [upstream UI limitations](https://github.com/anomalyco/blood/tree/v0.0.20/pkg/ui)
before shipping, especially screen reader support on Linux.

## Make it yours

- Edit `app/main.blood`. Keep state in the model, describe the view in
  `draw` and handle typed messages in `on`. Use stable control keys and
  keep the keyboard and accessibility test in `app/main_tests.blood` current.
- `desktop.run` opens a resizable 960 × 640 window with a requested minimum
  of 480 × 320 logical points. It closes the host on exit. A normal close
  returns 0. An unavailable window returns 2. The smoke check submits one
  frame and exits, returning 3 if there was no frame to submit.
- The library declares no ambient capabilities. The entry point uses
  `.Env` to read command-line arguments and supplies `ui.WindowHost`.
  Only the pinned UI dependency receives native FFI and its live-resize
  callback. Add any new permissions explicitly in the app manifest.
- For download UI, start a new `desktop.UpdateProgress { total: length }`
  per attempt. Call `advance(bytes)` for each chunk. The count saturates,
  and `percentage()` rounds down and caps at 100. Omit the total or pass
  zero for indeterminate progress. The app owns verification, installation,
  storage, reporting, consent, signing and delivery.

Linux uses [linux-cc](linux-cc) because Blood 0.0.20 disables inline assembly
in fetched native code. The script selects the UI host's no-assembly path
and links its desktop libraries explicitly. Set `CLANG` to override `clang-19`.
It leaves the locked dependency sources unchanged.

## Verify and roll back

Run these from the app root after fetching packages. The smoke check needs
a display. Use `xvfb-run -a` on headless Linux with a software Vulkan driver.

```sh
node shared/dust-wave-platform/scripts/check-desktop-consumer.mjs
blood check
blood test --frozen
blood run -- --smoke-test
```

The generator refuses an existing directory. It uses the committed local
Platform HEAD, stages the gitlink and `.gitmodules`, and writes
`platform-desktop.json` with the full commit and exact package versions.
Commit the generated sources, manifests, lock, contract and gitlink together.
Make the Platform commit available on its remote before sharing the app.
Other checkouts need `git submodule update --init` and `blood pkg fetch`.
The first fetch verifies the locked sources and caches their receipts.
Run `blood check` before frozen builds and tests on a fresh machine.

For upgrades, review the Platform gitlink, contract, compiler version in
`workspace.blood` and `package.lock` together. Keep your app's edited views.
To roll back, revert the consumer upgrade commit, update the submodule,
select the prior compiler, fetch the lock and rerun the checks.

When changing Platform, run `blood check`, `blood lint --frozen app/*.blood desktop/*.blood`
and `blood test --frozen` from this directory after setup. Verify the
**committed** starter with `node --test create.test.mjs` on macOS or
`xvfb-run -a node --test create.test.mjs` on Linux.
