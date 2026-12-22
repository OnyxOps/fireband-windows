# Fireband migration and release guide

## User behavior

The app and setup manager display Fireband. The hosted client opens https://chat.fireband.app; the old hosted origin is no longer trusted for production content. Release discovery and help links use OnyxOps/fireband-windows. The manager checks for releases on launch, keeps folder selection available, and runs the verified setup engine silently. Windows can still request administrator permission.

Fresh manager installations default to C:\Program Files (x86)\Fireband. Existing Palisade installations remain discoverable through their previous directories and uninstall entries. The Windows executable stays Palisade.exe, the app ID stays org.onyxops.palisade, and existing native wire protocols are retained. Fireband uses its own local profile. The native updater accepts exact Fireband and legacy Palisade product labels, while continuing to require matching publisher, version, executable and installation path.

## Source provenance

The Windows source comes from cortezdemartino/palisade-windows commit eb1a42ade6733299546240d6b0532b0308e54741. Manager runtime source was recovered from the pinned manager-v1.0.1 artifact, then updated with the repository's newer shared verifier and Manager integration. Manager and desktop use the same pinned public key and packaged transition history. No private keys are included. Historical signed bytes, executable identities, native schemas and frozen companion fixtures remain compatibility contracts.

## Build and release

1. Install Node.js 24 LTS and the pinned Rust toolchain with Windows C++ tools. Run npm ci and npm run check.
2. Run npm run build:manager. Output: manager/dist/Fireband-Manager-1.0.2-x64.exe. This also updates assets/manager-release.json and stages the exact bytes in .manager/.
3. Review and commit the regenerated pin with its matching source. Publish the pinned manager tag and executable in OnyxOps/fireband-windows before running remote packaging workflows. The old manager artifact must not be substituted.
4. Build the desktop candidate with npm run package:win. BeforePack checks the manager pin and builds the native helpers.
5. Test a fresh per-user install, Program Files elevation, discovery of Palisade installations, repair, a signed update, cancellation, relaunch and authenticated profile retention on a disposable Windows device. Confirm the Fireband endpoint works and old/lookalike origins are rejected.
6. Configure the authorized signing secrets in the new repository using the existing release workflow secret names. Reuse the established signing trust; do not create a new key or edit fingerprints merely to get a build through. Secrets must never be posted in issues or committed.
7. Publish only after signing, full candidate checks and installed-upgrade acceptance. Existing installations still on the old feed require an explicit bridge release there or a manual manager bootstrap; this branch does not silently redirect their installed binaries.

## Current limitations and recovery

This is source and local build preparation, not a production deployment. No DNS, homeserver identity or backend settings are changed. The hosted service must serve the chat client at chat.fireband.app. If online discovery has no signed release yet, use a correctly signed offline bundle; do not bypass signature checks. An unavailable manager can be recovered with the official matching executable. Never force-close the app during assistance cleanup or delete profile directories to repair an installation.

## Local-data policy update

Legacy Palisade replacement now removes old local profiles, settings and cache only after the Fireband install is verified. Fireband has its own profile at `%APPDATA%\Fireband`, which is always retained. Server-side messages and files are not deleted. See [Legacy replacement](FIREBAND-LEGACY-REPLACEMENT.md).

Both Windows apps pull signed updates from OnyxOps/fireband-windows. The installed desktop app checks at launch and applies a verified update through its safe restart when automatic checks and downloads are enabled. A paused updater or active assistance can defer installation. The portable manager checks at launch for its own signed update on the same desktop release. It replaces its writable launcher and reopens with the selected installation when applicable. A read-only or renamed launcher can still be updated by downloading the official manager. Older managers require an initial download of a self-updating version.

The GitHub repository is currently private. The apps use unauthenticated HTTPS release requests, so the selected release feed must be readable without a GitHub login before the updates can roll out. Keep GitHub credentials out of the binaries.
