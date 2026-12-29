# Fireband theme and branding

The desktop window, settings, notifications, update dialogs, crash recovery and setup manager use Fireband wording. Icons and the manager mark/wordmark come from the supplied December 2026 launch kit. The theme uses ember orange, charcoal and warm white; amber identifies unread activity. Headings use Space Grotesk, with Inter for body text. Fonts are bundled locally and require no network request. The manager supports dark, light and system appearance.

Compatibility identifiers still contain palisade: executable names, profile partitions, installed-app identity, native protocols, authenticated signature domain separators, IPC channels and legacy installation lookup. They are not display copy and must remain stable for existing installations. The brand kit is reference material; it does not authorize changes to signing, encryption, production feature gates or deployment.

Rebuild with npm run build:manager and npm run package:win after changing assets. The first command regenerates the Manager size/hash pin. Installed-upgrade acceptance is still open ([issue 14](https://github.com/OnyxOps/fireband-windows/issues/14)). The hosted chat.fireband.app web application is maintained in its own repository and is not changed by this Windows theme update.
