# Build and release operations

For what is published and what has not been proven, see [current status](STATUS.md).

U1 requires reviewed version-matched editorial input before packaging/signing.
Run `npm run release:notes`, then the normal checks and packaging workflow.
`npm run verify:update-package` checks the archive, trust anchors and bundled
helper hash. `npm run test:update-policy` compiles and runs a no-install
probe for the NSIS running-client refusal and one-shot installer permit.
Publication also verifies the signed notes sidecar. See the
[release-note format](RELEASE-NOTES-FORMAT.md) and the source integration kit.

Run the [installed-upgrade procedure](U1-INSTALLED-UPGRADE.md) on an approved
disposable VM before approving a release. It has no recorded run yet, and 0.3.7 to 0.3.13
were published without one ([issue 14](https://github.com/OnyxOps/fireband-windows/issues/14)). A failed install
may need an official Manager repair. Keep the existing profile and stage
receipts while diagnosing the failure. See [the native updater guide](NATIVE-UPDATER.md).

## Windows Settings checks

The normal Windows build includes the seven-category Settings fixture in
`npm run test:window-controls`. It opens isolated app-owned views, records actions
and captures screenshots without changing Windows preferences or using accounts.
To check the packaged Settings sources after `npm run package:win`:

```powershell
npm run verify:update-package
npm run verify:assist-package
$env:PALISADE_WINDOW_SMOKE_ASAR = (Resolve-Path out/win-unpacked/resources/app.asar).Path
try { npm run test:window-controls } finally { Remove-Item Env:PALISADE_WINDOW_SMOKE_ASAR }
```

Inspect `out/settings-ux/*.png` as well as `out/settings-ux-result.json`.
Windows CI uploads these with the installer artifact. They use display fixtures,
not production release metadata. Layout, text zoom and emulated DPI/contrast
checks do not replace physical scaling or screen-reader acceptance.
See [the UX evidence](evidence/2026-11-14-windows-ux-1.md).

## Assist process ownership checks

The [RC-3 source/session checkpoint](evidence/2026-11-13-rc3-source-session.md)
adds private source fencing and independent socket inspection to the retained
endpoint. Source Stop and peer.close acknowledgements mean admission is fenced;
they are not positive child/mirror cleanup evidence. A failed final proof still
blocks an update restart. Ordinary Quit continues after its time limit. Release builds select
`native-input`, `native-shared-control` and `production-assist`; the resource features stay off.

`npm run test:assist-process` exercises both the existing private channel and the explicit owned-process monitor against the default release helper and the all-features debug helper. These fixtures have no input, enrollment or clipboard authority. The owned monitor negotiates `channel-and-process-exit`; it does not prove held-input release and is not acceptance evidence for Assist. A crash or invalid proof retains failed quit/update ownership. Diagnose the failed holder; do not force-complete it or kill a real cleanup process to install an update. [Current evidence, failed attempts and runtime prerequisites](evidence/2026-11-08-process-monitor.md).

## Requirements

- Windows x64 build runner (GitHub Actions uses `windows-latest`)
- Node.js 22.13 or later and npm (24 LTS recommended), the pinned Rust toolchain and the Visual Studio C++ build tools
- A private Ed25519 update signing key matching `assets/update-public-key.pem`
- GitHub repository write permissions to create version tags and releases

The signing key is used solely for release metadata. Windows publisher signing is separate. The release workflow requires it; none of the published builds has it yet ([issue 13](https://github.com/OnyxOps/fireband-windows/issues/13)).

## Local build

```powershell
npm ci --no-audit --no-fund
npm run check
npm audit --omit=dev --audit-level=high
npm run package:win
```

Output: `out/Fireband-Setup-<version>-x64.exe`. Run `npm run build:manager` first, or supply the pinned Manager as described in [Building](../BUILDING.md). The Windows build workflow uploads an installer artifact for testing on pull requests and pushes to `main`. GitHub Actions is switched off for this repository at the moment. Such CI artifacts are not official releases.

## Set up release signing

The repository contains the update *public* key. Keep the matching private key out of Git history, issue attachments, chat transcripts and release assets.

Create the `release` environment in repository Settings > Environments, configure required reviewers and restrict deployment tags to `v*`. The workflow refuses publishing without required reviewers. Store the base64 representation of the private PEM as an environment Actions secret `PALISADE_UPDATE_SIGNING_KEY_B64`. From PowerShell with the GitHub CLI installed and authenticated:

```powershell
$path = 'C:\secure\palisade-update-private-key.pem'
[Convert]::ToBase64String([IO.File]::ReadAllBytes($path)) |
  gh secret set PALISADE_UPDATE_SIGNING_KEY_B64 --env release --repo OnyxOps/fireband-windows
```

The signing script confirms the private key matches the public key shipped with the client. Release signing fails if the secret is absent or incorrect. Generate a new production key before the initial distribution if the existing private key has been exposed.

## Publish

This is the intended path. The workflow has not completed a run in this repository: its runs for 0.3.7 to 0.3.9 failed, and later releases were made without it. It also refuses executables without a trusted Authenticode signature.

1. Review and test the Windows build. Confirm the `package-lock.json` changes and version bump.
2. Set the version in `package.json` and `package-lock.json` to the intended release version. Add `docs/RELEASE-<version>.md` and `release-notes/<version>.json`.
3. Merge the approved changes to `main`.
4. Tag the exact reviewed commit and push the tag:

```powershell
git tag v<version>
git push origin v<version>
```

The [release workflow](../.github/workflows/release.yml) installs locked dependencies, runs the tests and production-dependency audit, builds the NSIS installer, checks the Windows publisher signature of the app, installer and Manager, signs all three manifests with the protected Actions secret, verifies the manifests and installer, then transfers the artifacts to a separate publish job. Build and signing use read permissions; only the publish job receives `contents: write`. That job verifies the artifacts again before creating a public GitHub Release. It rejects tags that do not match `package.json`.

Required release assets:

- `Fireband-Setup-<version>-x64.exe`
- `Palisade-Setup-<version>-x64.exe`: the same installer under the name the manifests sign, for copies on 0.3.7 and 0.3.8
- `release.json`: v1 signed SHA-512 manifest for clients using this format and the current trust anchor
- `release-v2.json`: v2 signed SHA-256 and SHA-512 manifest for clients using this format and the current trust anchor
- `release-v3.json`: signed download URL and authenticated transition chain, required by every Fireband release
- `release-notes-v1.json`: signed release notes
- `Fireband-Manager-<version>-x64.exe` and a copy named `Fireband-Manager-x64.exe`
- `manager-update-v1.json`: signed update information for the Manager
- `SHA256SUMS`: conventional checksum of both installer names

Do not upload unsigned or unverified replacement assets under an existing version. Publish a new tag and version for each release. GitHub Releases must remain publicly downloadable; a private repository requires another authenticated distribution design.

## Compatibility and response

Fireband 0.3.7 introduced a new update signing key, so every Palisade installation needs one manual run of Fireband Manager. Copies on 0.3.7 and 0.3.8 accept only the `Palisade-Setup` file name, which 0.3.10 to 0.3.13 do not carry. Later releases sign and publish that name again, so these copies can update themselves. The application ID `org.onyxops.palisade` and the `persist:palisade-desktop` browser partition name are unchanged, but the profile now lives in `%APPDATA%\Fireband`. Verify upgrades in Windows testing.

If a release is withdrawn, remove it from the latest-release feed through GitHub release management and publish a fixed version. Follow [UPDATE-SIGNING.md](UPDATE-SIGNING.md) for authenticated future rotation and separately authenticated recovery after key loss or compromise.

The website's Manager download is a mirror of the latest release. See the [landing page notes](../landing/README.md).

Validate artifacts locally with `node scripts/verify-release.cjs out`. This requires no private key. Never replace the pinned public key to make an unknown private key pass. Remove the repository-scoped signing secret after the environment-scoped secret is configured and tested.

The reproducible upgrade procedure is in [UPGRADE-TEST.md](UPGRADE-TEST.md). The current execution evidence and release prerequisites are in [TEST-RESULTS.md](TEST-RESULTS.md).

Historical Palisade note: the sole earlier test client required a manual v0.2.2 bootstrap because its original private key was lost. That key was replaced again by the Fireband key in 0.3.7. See the signing guide for fingerprints, operator scope and the production publication gates. After future rotation, retain the bootstrap private key as the protected legacy-signing secret while compatibility clients exist.

## Historical M4G-WINDOWS preparation gate

This section and the next two were written before Assist was enabled. The owner turned it on for release builds on 2026-12-08. See [current status](STATUS.md#assist).

The owner subsequently authorized publishing the disabled desktop update as v0.3.1. That authorization covers the fresh release/signing workflow and does not activate native Assist, approve personal-desktop input or establish full Assist acceptance. The stopped v0.3.0 tag remains unchanged. Follow [the v0.3.1 notes](RELEASE-0.3.1.md); do not describe this update as full Assist.

The desktop has a compatible v1 description bridge and inactive native/capture components. Owner architecture approval is recorded under project-palisade#33. Full Assist remains blocked by the canonical native adapter, production enrollment, companion authority defects and Windows/cross-client acceptance documented in [ASSIST-INTEGRATION.md](ASSIST-INTEGRATION.md). Main builds include packaged permission-boundary checks. The attempted 0.3.0 publication was stopped at the owner's request; the earlier request is not authorization to retry a disabled Assist release. The current goal is full Assist release testing. Keep the existing v0.3.0 tag unchanged and choose a fresh version/tag for a future qualified candidate. Native endpoint implementation, test installation, activation and release retain their applicable approval gates. CI artifacts alone are testing evidence, not approved releases. App-owned window capture is tested; monitor/privacy and cross-client E2EE acceptance remain unexecuted.

## Native guardian build prerequisite

The application exit/update preparation hook is mandatory. A pending or failed registered cleanup holder must prevent manager copying/launch and retain the application. Validate this through npm run check and the real quit fixture included in npm run test:window-controls; repeat against the packaged ASAR. The fixture uses a fake holder, so native input-child/installed-upgrade acceptance remains separate. If preparation is blocked, leave cleanup alive and retry after it completes; do not bypass the barrier by killing its owner.

Windows packaging now requires the pinned Rust toolchain, Visual Studio C++ linker and locked native dependencies. Run npm run test:assist-native, npm run build:assist, npm run test:assist-process and npm run verify:assist-package in addition to existing checks. CI also requires cargo-audit 0.22.2 with no advisory warnings. Missing native build, license, audit or integrity evidence fails preparation before release signing. See [the reproducible procedure](ASSIST-NATIVE-GUARDIAN.md). At that time the bundled guardian was inactive; release builds now start it. Do not enroll an identity as a substitute for missing companion authorization. Preserve the stopped v0.3.0 tag and require a fresh qualified release version.

The component capture runner also executes against packaged ASAR modules in both workflows. It checks fresh per-run evidence with Electron 44.7.2 and release file-protocol restrictions. It captures only an app-created window or canvas. See [ASSIST-CAPTURE.md](ASSIST-CAPTURE.md). Do not enable sensitive Cargo features or launch the endpoint on a personal desktop to substitute for missing release qualification.

## Assist Profile 2 verification

Use Node 22 for the existing TypeScript contract harness, matching the Windows Actions configuration. System Node 26 rejects transform mode; do not disable provenance checks to bypass it. Run `npm run check`, `npm run test:assist-native` and the no-input process/package checks before pushing native changes. The Profile 2 fixture bytes and provenance remain pinned. See [the component evidence](evidence/2026-11-08-profile2-native.md) for scope and unverified gates. Release builds select only the features listed in `PRODUCTION_FEATURES` in `scripts/build-assist.cjs`; keep the resource features out of distributed artifacts. No production signing, installation or activation is authorized by a component test pass.

## Windows shell registration

NSIS refreshes the installed-scope Start menu shortcut on updates, records App Paths and InstallLocation, and writes the product publisher metadata. The custom uninstall hook removes only App Paths values still pointing at that installation. Normal NSIS shortcut removal remains in place. The app ID, install GUID and account/session locations are unchanged.

Packaged startup reuses a correct all-users shortcut or repairs its per-user shortcut with an explicit target, icon, working directory and existing app ID, registers executable lookup under HKCU, and removes only an Electron shortcut that incorrectly uses the production Palisade ID. Development uses a distinct app ID. The running packaged window has explicit relaunch metadata. The app does not change pinning policies, clear Windows databases or pin itself.

Run `npm run check`, build Windows, then run `npm run test:window-controls` with `PALISADE_WINDOW_SMOKE_ASAR` pointing to the packaged archive. That runner includes a real Windows shortcut roundtrip and native window metadata fixture in an isolated output folder; registry commands are intercepted there. Physical installer/upgrade/uninstall and interactive taskbar pin acceptance remain separate manual checks. Do not confuse the isolated fixture with a full installation test.

The v0.3.2 release workflow was stopped before signing/publication when the owner requested the update-manager wording fix. Keep its tag unchanged at7019c65ebc9168095f4752a74b30bdb60a38ffa6 and use the fresh v0.3.3 tag for the combined desktop update.
