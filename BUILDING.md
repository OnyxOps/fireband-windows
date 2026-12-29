# Building

Use Node.js 24 LTS on Windows x64 (22.13 is the minimum, and the workflows use 22) and install the locked development dependencies with npm ci. The native helpers also need the pinned Rust toolchain and the Visual Studio C++ build tools.

## Pinned update manager

The desktop app installs routine updates through its native helper. Its manual repair option opens the bundled Fireband Manager. The Manager source is in `manager/`. Its release tag, filename, byte length and SHA-256 are pinned in `assets/manager-release.json`, currently Manager 1.0.5 from the `manager-v1.0.5` prerelease.

Two ways to supply it:

- Run `npm run build:manager`. It builds the Manager from `manager/`, writes a new pin and stages the exact bytes in `.manager/`. The Windows build workflow does this.
- To package with the published Manager, download the pinned asset into `.manager`, or set `PALISADE_MANAGER_EXE` to that file outside the source tree. The release workflow does this.

The packaging hook rejects a missing, truncated or substituted Manager. Stable desktop update checks ignore the `manager-v*` prereleases. Replacing the Manager requires a reviewed pin change; never silently replace an existing public release asset.

## Verification and packaging

Run npm run check, npm run test:window-controls, and npm audit --omit=dev --audit-level=high. Build the installer with npm run package:win; the output is `out/Fireband-Setup-<version>-x64.exe`. Set PALISADE_WINDOW_SMOKE_ASAR to the absolute path of out/win-unpacked/resources/app.asar and run npm run test:window-controls again.

Run `npm run test:update-native` and `npm run test:update-policy` on Windows.
After packaging, run `npm run verify:update-package` to confirm the helper
integrity and its read-only version and parent checks. For the end-to-end
installed test, see [the qualification procedure](docs/U1-INSTALLED-UPGRADE.md).

The updater and Assist helper hashes are recorded before ASAR packaging. The
builder leaves those two executable files untouched during optional
Authenticode signing of the main app and installer.

The Windows UI test temporarily applies the release file-protocol restriction to the development Electron runtime and restores its original setting afterward. Close development Electron processes first. The test verifies each icon's visible pixels, panel sections and actions, hover colors, maximize/restore/minimize/close behavior, and remote-page isolation. Disposable test profiles and screenshots stay under out. The release workflow requires source and archive checks before signing.

## Release

Review the [migration and release guide](docs/FIREBAND-MIGRATION.md) and [update signing](docs/UPDATE-SIGNING.md). The package version must match its version tag, and `docs/RELEASE-<version>.md` and `release-notes/<version>.json` must exist. The release workflow requires a protected release environment with a reviewer, the update signing key, and a trusted Authenticode signature. Missing credentials stop it. It has not completed a run in this repository; the published releases were made outside it ([current status](docs/STATUS.md#what-has-not-been-proven)). The read-only build/sign job uploads explicit artifacts, and a separate publish job verifies signatures, installer hashes and the manager pin before publication. An existing public release is never overwritten. A staged draft must target the exact tagged commit before it can be published.
