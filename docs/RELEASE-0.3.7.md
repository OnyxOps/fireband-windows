# Fireband Desktop 0.3.7

The Windows app and setup manager now use Fireband branding. This version opens fireband.app; 0.3.8 moved it to chat.fireband.app. Its updates and support use OnyxOps/fireband-windows.

Existing Windows app identity, executable names and update signing trust are retained. After verifying a replacement, the manager removes the old local Palisade data. Fireband stores and retains its own profile. The manager recognizes Fireband and legacy Palisade installation labels and keeps setup hidden behind its interface.

Published on 2026-12-12 with Fireband Manager 1.0.3. Fresh installation, elevation, signed upgrade, relaunch and profile retention had not been verified on a disposable Windows device. Palisade installations need one manual run of the Manager. Assist is on in this version: the native helper starts with the app, and screen sharing and remote control ask for approval on the PC.

### Startup updates

Fireband Desktop checks for updates on launch and restarts to install a verified release while automatic checks and downloads are enabled. The portable Manager checks for a signed update to itself on launch. Both use the new Fireband Windows repository and show the Fireband emblem.
