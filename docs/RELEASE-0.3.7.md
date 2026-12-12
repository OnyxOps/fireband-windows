# Fireband Desktop 0.3.7

The Windows app and setup manager now use Fireband branding. The app opens fireband.app, and updates and support use OnyxOps/fireband-windows.

Existing Windows app identity, executable names and update signing trust are retained. After verifying a replacement, the manager removes the old local Palisade data. Fireband stores and retains its own profile. The manager recognizes Fireband and legacy Palisade installation labels and keeps setup hidden behind its interface.

This is a release candidate. Do not publish it until fresh installation, elevation, signed upgrade, relaunch and authenticated profile retention are verified on a disposable Windows device. Existing installed clients still using the old feed need an explicit bridge release or a manual manager bootstrap. Assist remains disabled.

### Startup updates

Fireband Desktop checks for updates on launch and restarts to install a verified release while automatic checks and downloads are enabled. The portable Manager checks for a signed update to itself on launch. Both use the new Fireband Windows repository and show the Fireband emblem.
