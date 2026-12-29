# Fireband MSIX local test

The x64 test package uses the separate `OnyxOps.Fireband.LocalTest` identity. Windows manages its install location. It includes the existing Assist helper and uses Windows package updates. Launch at sign-in is unavailable in this test build.

## Build

On Windows, with the repository dependencies, Rust and Windows SDK tools installed, run `scripts/build-msix.ps1`. For a test signed with a local certificate, pass `-CertificateThumbprint` for a certificate in the current user's personal store with subject `CN=Onyx Operations Group Fireband Local Test`. The `.msix` is written to `out/msix`.

## Test the migration

Use a disposable Windows test machine or account. The local package certificate needs to be trusted on the test machine before installation. Start with the published EXE 0.3.11 and sign in under the same Windows account that will run the MSIX. Set a non-default Fireband preference and check Assist with a second device.

1. Install the local MSIX and leave it closed. Quit the EXE from its tray menu and wait for Assist to stop.
2. Run `scripts/migrate-msix-profile.ps1` as the same Windows user before first launching the MSIX. It copies the existing Fireband profile into the package's local state. The original EXE profile is retained for rollback.
3. Open **Fireband (MSIX test)**. Verify sign-in, locally stored data and the changed preference. Test notifications, clipboard copying, screen sharing, remote-control approval and all three ways to stop Assist (the bar at the top of the screen, the tray menu and Ctrl+Alt+Shift+F10). Quit and relaunch to check that data persists. Repeat with a higher MSIX version signed with the same test identity.

The two installations use separate profiles after the copy. Neither installation should be used to overwrite the other's profile. The Store package will use its assigned Partner Center identity, so it needs its own migration test.
