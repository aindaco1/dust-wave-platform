# Finder Quick Actions

Build one Finder service around a bundled executable or script. Python 3.9+
and its standard library are enough to generate the bundle. The installed
workflow calls the worker directly and has no dependency on Platform.

## Make a new action

[Pin Platform](../../docs/consumer-adoption.md#pinning-and-ownership) at
`shared/dust-wave-platform` in the consumer repository. From that repository
root, create `quick-action.json` and put the worker and a PNG icon in the
bundle's Resources directory. This example copies the selected paths to the
clipboard, one per line. Supply your own `icon.png` (128 × 128 works well).

```sh
cat > quick-action.json <<'JSON'
{
  "version": "0.1.0",
  "name": "Copy Paths",
  "fileTypes": ["public.item"],
  "command": ["/bin/sh", "copy.sh"]
}
JSON

resources="Copy Paths.workflow/Contents/Resources"
mkdir -p "$resources"
cp icon.png "$resources/workflowCustomImage.png"
cat > "$resources/copy.sh" <<'SH'
[ "$#" -gt 0 ] || exit 0
printf '%s\n' "$@" | /usr/bin/pbcopy
SH

tool=shared/dust-wave-platform/tools/macos-quick-action/quick_action.py
python3 "$tool" --build
python3 "$tool" --verify
```

Commit the manifest and the complete `.workflow`, including generated files.
On a Mac, `python3 "$tool" --install` copies it to `~/Library/Services/` and
refreshes Services. Select files in Finder and choose **Quick Actions → Copy
Paths**. To install and invoke it with Automator in one step, use
`python3 "$tool" --run -i "/path/to/a file"`. Both commands update an existing
workflow of the same name. Keep the installed filename unchanged.

## Contract

- `version` must match the tool's [VERSION](VERSION) at the pinned gitlink.
  `name` supplies both the Finder menu title and bundle basename.
- `fileTypes` lists Finder uniform type identifiers. Optional `inputType` sets
  both Automator input fields and defaults to `com.apple.Automator.fileSystemObject`.
  For PDFs use `["com.adobe.pdf"]` and `"com.apple.Automator.fileSystemObject.PDF"`.
- `command` starts with a bundled executable filename or an absolute interpreter
  path. Remaining entries name files in Resources. For example, use
  `["convert"]` or `["/usr/bin/osascript", "run.applescript", "worker.py"]`.
  The launcher appends the selection as separate arguments and preserves the
  worker's exit status. Put flags, prompts, conversions and error handling in
  the worker. Keep all runtime resources and dependencies in the consumer.
- `--build` writes only `Contents/Info.plist`, `Contents/document.wflow` and
  `Contents/QuickLook/Thumbnail.png`. Edit the manifest and Resources, then
  regenerate. On macOS the CLI also lints both property lists with `plutil`.
- `--verify` checks the manifest, command files, PNG signature and exact generated
  bytes without writing. Invalid inputs or stale outputs stop installation.
  Installation uses `ditto` and leaves unrelated files in place. A copy or
  registration error exits nonzero and may leave the copy in Services.
  Consumer tests should cover the worker's dependencies and actual behavior.

Run `python3 -B -m unittest discover -s tools/macos-quick-action` from Platform
for the builder tests. They also run under `npm test`.
