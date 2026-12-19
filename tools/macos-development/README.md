# Mac development signing

Use [Development.xcconfig](Development.xcconfig) for a Mac app or UI test
target that needs an embedded development profile. The optional
[SiriPreview.xcconfig](SiriPreview.xcconfig) includes those settings and
defines `SIRI_PREVIEW` for arm64 macOS compilations. Neither file sets a team,
a bundle identifier, entitlements, an architecture list or a deployment target.

## Set up a project

1. Use the app's own Debug or dedicated preview configuration. Include the
   relevant file from the pinned Platform checkout in that configuration's
   xcconfig, or select it as the target's base configuration. Keep Release,
   Developer ID, notarization and updater configuration separate. Use
   Development for the UI test target and SiriPreview for the preview app.
2. Choose the app's team locally in Xcode or pass `DEVELOPMENT_TEAM` at build
   time. Each developer signs in with their Apple Account and uses their own
   Apple Development certificate and private key in Keychain. Check for target
   overrides of the xcconfig in Xcode's Levels view.
3. Use a registered test Mac. A wildcard development profile can cover
   multiple bundle identifiers on the same team when the app needs no
   capability requiring an explicit App ID. Let Xcode manage a matching
   profile for each target. Keep Apple-issued profiles in Xcode's local
   profile library. Never check in a profile, team setting, certificate,
   device list, API key, private key or signed build.
4. Build and verify the product. For example, run this from the app project
   with local variables set for its scheme, team, Platform path and app path.

```sh
xcodebuild -scheme "$SCHEME" -configuration Debug -destination 'platform=macOS' \
  DEVELOPMENT_TEAM="$DEVELOPMENT_TEAM" build
node "$PLATFORM/scripts/check-mac-development.mjs" "$APP"
```

Xcode can sign a Mac app without embedding a profile if the app uses only
unrestricted entitlements. These settings request the profile explicitly.
When provisioning is needed, use Xcode's Signing & Capabilities pane or
add `-allowProvisioningUpdates` for an authorized team. Add
`-allowProvisioningDeviceRegistration` only when registering a new test Mac.
This consumes an annual device slot. Apple silicon registration uses the
provisioning UDID. See Apple's [device registration guide](https://developer.apple.com/help/account/devices/devices-overview/)
and [development profiles](https://developer.apple.com/help/account/provisioning-profiles/create-a-development-provisioning-profile/).
For renewal, let Xcode refresh the profile, rebuild and recheck both products.

## What the check proves

The read-only check verifies the signed bundle and nested code, looks for an
unexpired Apple Development signer in the embedded Mac profile, then compares
the team, application identifier, local Mac and expiry. It exits nonzero on a
mismatch or an unreadable field. It does not contact the developer account,
register devices or print identifiers. It uses Apple's current profile layout
for diagnostics. Apple's [provisioning technical note](https://developer.apple.com/documentation/technotes/tn3125-inside-code-signing-provisioning-profiles)
explains why the OS remains authoritative. Independently check the app's
sandbox, entitlements, real execution and distribution requirements.

### Comparing an explicit App ID with a wildcard

For a controlled signing test, use the same disposable app, team, certificate
and Mac for both builds. Register the [explicit App ID](https://developer.apple.com/help/account/identifiers/register-an-app-id/)
for that bundle and create a [Mac development profile](https://developer.apple.com/help/account/provisioning-profiles/create-a-development-provisioning-profile/).
Select it for the app's test configuration only. The UI test runner has its
own bundle ID and can keep automatic signing on the same team.

Clean the test build when changing profiles. An incremental build can leave
the old signature sealing a replaced `embedded.provisionprofile`. Verify the
actual app and runner before running the test.

```sh
node "$PLATFORM/scripts/check-mac-development.mjs" --require-explicit "$APP"
node "$PLATFORM/scripts/check-mac-development.mjs" "$RUNNER"
```

The optional flag rejects wildcard profiles even when the signed executable
has a concrete application identifier. It checks exact App ID coverage.
It does not pin a specific profile UUID or establish Siri availability.
The default check continues to accept matching wildcard profiles.

## Siri preview

Keep new types and conformances behind both a compile flag and Swift
availability. Guard executable paths with `if #available(macOS 27.3, *)`.
Use the installed SDK's AppIntents module version as an additional build
guard, since earlier Xcode 27 SDKs can use the same Swift compiler version.
The verified 27.3 SDK provides AppIntents 301.2.12.2. Recheck with each SDK.

```swift
#if SIRI_PREVIEW && os(macOS) && arch(arm64) && compiler(>=6.4) && canImport(AppIntents, _version: 301.2.12.2)
@available(macOS 27.3, *)
extension ExistingAction: ToolIntent {}
#endif
```

The example promotes an existing App Intent and preserves its deployment
target. Put the availability annotation on the entire declaration for a
new action. A SwiftPM assembly script must pass the flag explicitly for its
preview build. SwiftPM does not read target xcconfigs by itself.

Compare the packaged standard build with the preview using the
[metadata checker](../../packages/test-core/README.md#app-intents). Use a
separate bundle ID for a disposable Xcode test host, and give it the same
team as the test runner. Use fictional data and a dedicated Mac. Apple's
[Siri preview](https://developer.apple.com/documentation/appintents/siri-ai-developer-preview)
also requires an eligible system, region and Siri setup. Local authentication
for UI automation may be required. See the [rollout and acceptance plan](../../docs/macos-siri-app-intents-plan.md).

## First-time SwiftPM adoption

For an executable with no existing intents, put the new declaration and
its registration behind the build guard above. Use
`@available(macOS 27.3, *)` and `@AppIntent(.tool)` on the type. Test the app
command independently, including a missing or stale owner. From Platform
run the following on an Apple silicon Mac with Xcode 27.3.

```sh
node scripts/check-swiftpm-siri.mjs "$PACKAGE" "$PRODUCT" "$MODULE" "$MINIMUM" "$ACTION_ID"
```

Supply the Swift package directory, executable product name, app module,
existing minimum including the minor version, and one or more approved tool
type names. This development probe assumes that the package and executable
share a name and the module lives under `Sources`. It builds the trusted
package in a temporary scratch directory using Swift Build, reads the
arm64 executable minimum with `vtool`, and extracts the current compilation's
metadata. An absent tool, unexpected shortcut, mismatched minimum or missing
27.3 introduction fails the probe. Inspect the printed workspace and remove
it when finished. It contains build products and dependency checkouts.

Keep shipping assembly and signing in the consumer. Generate metadata from
the exact compiler output used to produce that app before signing. Do not
copy the probe's debug output into a release bundle.

## Qt and Tauri development builds

For a Mac host without existing intents, keep the Swift file, C header and
native implementation in the consumer. Declare only the operations that
the app owner can perform. Use fixed-width C types, explicit success and
failure, and no pointers into app state. On the main actor, check cancellation
before asking the current owner. Reject absent, busy or ambiguous owners
without saving a command for later. Keep private data out of results.

In a separate arm64 Debug build on Xcode 27.3, run the following against
the trusted consumer source. Use the same Swift guard and availability
annotation as for SwiftPM. Supply each expected tool identifier separately.

```sh
stage="$(node "$PLATFORM/scripts/build-mac-intent-object.mjs" \
  "$MODULE" "$MINIMUM" "$SWIFT_FILE" "$HOST_HEADER" "$ACTION_ID")"
```

The command prints a fresh temporary directory on success. It verifies the
exact tool inventory and macOS 27.3 introduction from the same compilation
that creates `Intents.o`. Link that object directly into the app with Swift
library search paths from `swift-library-path.txt` and `/usr/lib/swift`.
Copy the entire `Metadata.appintents` directory into the **installed**
`Contents/Resources` after any resource cleanup, before signing. Use a fresh
build directory, separate identifier and the app's existing minimum. Keep
the object, metadata and registration out of standard and non-Mac builds.

## Verify a first-time preview bundle

```sh
node "$PLATFORM/scripts/check-siri-preview.mjs" --new "$APP" "$MINIMUM" "$ACTION_ID"
node "$PLATFORM/scripts/check-mac-development.mjs" "$APP"
```

The first check reads the packaged metadata and executable. It requires
the exact set of new actions, an arm64-only preview, the requested binary
minimum, a compatible bundle minimum and weak ToolIntent imports. For
pre-13 targets it also checks weak linkage of the App Intents framework.
The second verifies development signing
and this Mac's provisioning. Run the consumer's dependency, helper and
entitlement checks separately. These checks cannot establish device discovery
or the result of a spoken request. Discard the temporary directory when done.
