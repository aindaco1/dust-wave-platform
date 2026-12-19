# Siri and App Intents on Mac

Updated December 17, 2026. Local Paper and Record previews each promote
five existing actions. Each preview adds two authenticated tools.
Standard builds keep zero custom tool markers. The
[metadata check](../packages/test-core/README.md#app-intents) passed on both
pairs of SwiftPM bundles. Their Mach-O minimums remain macOS 13 and 15
respectively. The [Mac development configuration](../tools/macos-development/README.md)
also produced a signed, provisioned Paper test app and UI test runner.
The Paper test host launched with disposable settings. A separately staged
Record build passed the same profile check and the app’s entitlement checks.

Four more native apps have opted-in source adapters. The
[SwiftPM development probe](../tools/macos-development/README.md#first-time-swiftpm-adoption)
found three tools each in CutNotes, Auto Subtitle, Podcast Visualizer
and MKV Magic. Each tool declares macOS 27.3 as its introduction. Standard
arm64 executables omit the new declarations. A separate x86_64 MKV Magic
build with the flag also omitted the action. Temporary arm64 development
bundles passed signing, metadata and linkage checks. Three used existing
signed app resources. MKV Magic used a fresh test bundle without optional
media tools. Repeat with complete consumer builds before distribution.

OwlSwitch, Dust Wave Installer, ASCII VJ Remix and Dust Wave Social link their own Swift actions through
[Platform's build helper](../tools/macos-development/README.md#qt-and-tauri-development-builds).
The Qt and Tauri development bundles passed the same checks at executable
minimums of macOS 26.0, 13.5, 13.0 and 11.0 respectively. The Qt bundle
required older-target builds of three libraries. Social weak-links the
App Intents framework itself. All four standard executables omit the tools.
Direct Swift calls tested dispatch to synthetic hosts for playback and setup.
Real app routing remains to be verified.

Live Siri execution, older-system runtime tests and distribution remain
open. No consumer pin, updater feed or release has changed.

Start with **Paper**, then **Record**. Both apps already package actions that
call their existing controls. Paper can prove that a request like “Snooze Paper
for 20 minutes” changes the right setting without involving recording permissions.
Record can then prove that requests reach the right capture session and respect
its state. Keep both pilots independently reversible.

## What can ship

| Integration | Intended use | Evidence needed |
| --- | --- | --- |
| App Intents and App Shortcuts | Give each app useful named actions in Shortcuts, Spotlight and supported Siri phrases. Preserve existing identifiers. | Test the installed, signed app, saved shortcuts and phrases on supported systems. |
| Siri-supported Apple schemas | Use a primary domain where the entire task matches Apple's contract. | Validate the complete use-case group, required entity queries and actual Siri behavior. |
| Custom Siri AI tools | Let Siri choose app-specific actions and fill parameters in natural language. | Test in the **Siri AI Developer Preview**. Keep this opt-in for development until Apple supports the intended distribution channel and the app passes acceptance there. |

[Apple's preview requirements](https://developer.apple.com/documentation/appintents/siri-ai-developer-preview)
call for macOS 27.3 or later, Apple Intelligence hardware and an eligible region.
Check [device and Siri languages and setup](https://support.apple.com/en-us/127893).
Use Xcode with a development provisioning profile on the test Mac or internal
TestFlight. External TestFlight and App Store installs do not enable custom
preview tools. Apple lists no ordinary Developer ID download path for this
preview. Treat direct DMGs and Sparkle updates as a separate distribution
test. An OS upgrade alone cannot enable the new actions in those builds.

**Siri stops using an app's App Shortcuts when the app adds a tool intent.**
Apple describes this in [Bringing custom actions and content to Siri](https://developer.apple.com/documentation/appintents/bringing-custom-actions-and-content-to-siri).
Keep the shortcut providers for other surfaces. Test every existing Siri task
in the preview before enabling it for anyone who relies on those shortcuts.
Keep a build with no tool declarations for comparison and rollback. A runtime
preference inside `perform()` cannot remove a declaration from build metadata.

Check [Apple's primary and Shortcuts-only domains](https://developer.apple.com/documentation/appintents/app-schema-domains)
per action. A Siri-supported schema already provides Siri integration. Do not
also mark that intent as a tool. For example, OwlSwitch is a candidate for
[Video](https://developer.apple.com/documentation/appintents/app-schema-domain-video)
only if it can provide both `playContent` and the required `IntentValueQuery`
within its privacy rules. Pausing playback alone does not qualify. Rendering,
recording, muxing and subtitle processing are different tasks from playing video.

## Build evidence before the OS upgrade

An Apple silicon Mac running 27.2.1 built temporary SwiftPM executables using
Xcode 27.3 (27C47), Swift 6.4.4 and the macOS 27.3 SDK. The checks used copies
of the consumer intent declarations, stand-ins for app services and Xcode's
`appintentsmetadataprocessor` with each build's own compiler constants.

| Fixture | Minimum macOS | Existing actions | App Shortcuts | Tool markers before → after |
| --- | --- | --- | --- | --- |
| Paper `8713988` | 13 | 5 | 4 | 0 → 5 |
| Record `4f64397` | 15 | 5 | 5 | 0 → 5 |

Both comparisons preserved action identifiers, titles, parameters, foreground
policy, availability annotations, shortcut definitions, entities and enums.
The fixtures marked all actions to check metadata coverage. This does **not**
establish that any action is safe to expose or that Siri invoked it.

- Putting `@AppIntent(.tool)` directly on a type available from macOS 13 or
  15 failed type checking. The sample passed with a 27.3 target and with
  `@available(macOS 27.3, *)` on a new type at both earlier targets. Marking
  an *existing* type that way would remove it from earlier systems.
- The comparison above used availability-gated conformance on the same
  declaration, illustrated below. This is an experiment. Xcode emitted a tool
  marker while the action retained its original availability. Older OS behavior
  and Siri recognition of this form still require testing.

```swift
#if SIRI_PREVIEW && os(macOS) && arch(arm64) && compiler(>=6.4) && canImport(AppIntents, _version: 301.2.12.2)
@available(macOS 27.3, *)
extension SnoozePaperIntent: ToolIntent {}
#endif
```

Compare that experiment with Apple's documented macro in an isolated
development target that can require 27.3. Prefer the documented macro for new
27.3-only actions. If the extension fails discovery or interferes with older
systems, keep the macro in the separate preview build. Avoid duplicate actions
in one app. Enable the build flag only with a validated SDK. An older compiler
must be able to omit the new declarations entirely. Preserve Record's pinned
release Xcode and all consumer minimums, including MKV Magic's Intel build.

## Where code belongs

1. **Each app** owns its concrete Swift intents, parameters, entity queries,
   localized descriptions, shortcut phrases, permissions, confirmations and
   results. Route `perform()` to one existing app command or state owner.
   Keep startup, signing, packaging and test targets in that repository.
2. **Shared verification** lives in the optional Node export
   `@dustwave/test-core/app-intents`. Both pilots check local inventories
   before comparing their standard and preview bundles with
   `scripts/check-siri-preview.mjs`. The checker requires exact shortcut
   coverage. Its optional `--add` list permits explicitly named new tools
   introduced in macOS 27.3. Existing actions may change only their
   declared tool markers. Keep
   compiler invocation, translations and approved identifiers in the app.
   The checker is development tooling and stays outside the bundle.
3. **Optional runtime candidate** is a separate Swift product under `desktop/`
   if two tested adapters show the same need, such as dispatch to a ready app
   handler with bounded waiting. An absent or stale handler must return
   unavailable without queuing a later mutation. Record the scope in an ADR
   before extending [desktop](../desktop/README.md). Keep it independent of
   Sparkle, speech and report transport. If no meaningful duplication appears,
   keep the adapters local. [AppIntentsPackage](https://developer.apple.com/documentation/appintents/appintentspackage)
   begins at macOS 14 and is unnecessary for app-local declarations.

The [speech package](adr/0004-native-speech-and-apple-generation.md) manages
local transcription and Foundation Models. Siri invokes explicitly declared
app actions through App Intents. It needs no shared speech engine, inference
session, command server, universal action vocabulary or new network permission.
Leave Foundation-only `support/`, the Qt updater, browser and Worker targets
unchanged. The [touch and Live Activities plan](macos-touch-and-live-activities-plan.md)
remains deferred and independent.

## Pilot and expansion

| Order | App | First task and boundary |
| --- | --- | --- |
| 1 | Paper | Keep legacy Shortcuts. Check the five-second clean view, the existing snooze timer and exclusions on a laptop with one separate external screen. |
| 2 | Record | Verify the five recording actions, including confirmed start. Check the two existing meters and a keeper bookmark against the exported playback clock. |
| 3 | CutNotes | Check session state. Review a cut-time range or step through untimed observations from the current local transcript. |
| 3 | Auto Subtitle | Check job state, explain accepted timing offset or drift, and sort reading-speed warnings without returning subtitle text. |
| 3 | Podcast Visualizer | Report render progress, focus unchecked low-confidence lines and confirm local export of approved chapters. |
| 3 | MKV Magic | Open the queue, review subtitle matches or group inspected files by packet-copy eligibility. Leave submission interactive. |
| 4 | OwlSwitch | Verify pause, resume and ten-second replay on Local playback. Check that reordering upcoming karaoke entries preserves the current song. |
| 4 | ASCII VJ Remix | Report enabled video outputs, save a dated visual preset and confirm the start of an eight-beat transition. Keep timing and output checks separate. |
| 4 | Dust Wave Social | Count scheduled posts and check local validation errors for today or this weekend without publishing. |
| 4 | Dust Wave Installer | Focus the setup window, a reported blocker or the current deployment receipt. Leave credentials, retries and installation interactive. |
| 4 | Grainery | Open Find in the active editor. Verify the maintained build and plugin boundaries before integration. |

For Qt and Tauri, test registration on cold launch and a closed command on the
Qt main thread or Rust host. Verify an acknowledgement from the actual owner.
An accepted player socket write alone cannot confirm that playback changed.
If a host cannot link the adapter, assess a consumer-owned App Intents extension with
explicit foreground handoff. Never assume another process shares an app
singleton. Keep non-Mac builds independent of Swift.

## Acceptance and rollback

- Characterize current app commands before adding declarations. Test unavailable,
  ambiguous, repeated, denied, expired and interrupted requests. Revalidate the
  active operation before mutation. Use explicit state changes where possible.
  Require appropriate authentication and an in-app confirmation for sensitive
  starts. Distinguish accepted, in progress, saved and failed.
- Use synthetic inputs. Return coarse state only. Exclude media, transcripts,
  project data, filenames, paths, credentials and raw errors from spoken results,
  donated content, logs and evaluation traces. Review entity visibility, lookup
  and cross-app transfer separately. Prefer a small enum or curated list for
  parameters. Never expose free-form commands or UI scripting.
- Compare the exact packaged metadata from both builds. Check that Launch
  Services resolves the intended copy. Verify saved Shortcuts workflows and
  Spotlight independently. Use [App Intents Testing](https://developer.apple.com/documentation/appintentstesting)
  for out-of-process execution and the Siri Integration Advisor for descriptions.
  Run [Siri Evaluations](https://developer.apple.com/documentation/sirievaluations/evaluating-your-apps-integration-with-siri)
  in a same-team UI test target on a physical test Mac. These evaluations
  perform real actions. Test typed and spoken requests, launch from quit,
  foreground context, background requests naming the app, and English and
  Spanish where supported. Check actual state and result after each request.
- Validate older OS versions, architectures, SDK exclusions, disabled Siri,
  sandbox, signatures, updater and consumer release checks independently.
  Record exact builds and unresolved tests. Keep preview code out of general
  distribution until channel support and shortcut parity are established.
- Follow [consumer adoption](consumer-adoption.md) for any extraction. Run
  `npm test` and the affected package suites, including
  `swift test --package-path desktop` for desktop changes. Pin immutable versions
  and full gitlinks, retain lockfiles and document before/after evidence per
  consumer PR. Roll back each consumer's adapter, packaging and pins together.
  Verify the previous app's actions resolve again. No data migration is needed.
