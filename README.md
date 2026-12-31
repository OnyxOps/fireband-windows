# Fireband for Windows

Fireband's Windows desktop app opens **https://chat.fireband.app**. Source, support and releases live in [OnyxOps/fireband-windows](https://github.com/OnyxOps/fireband-windows).

## Status

| | |
| --- | --- |
| Latest release | [Fireband 0.3.13](https://github.com/OnyxOps/fireband-windows/releases/tag/v0.3.13), published 2026-12-22, with Fireband Manager 1.0.5 |
| Source | `fireband-windows-migration`, open as draft [pull request 1](https://github.com/OnyxOps/fireband-windows/pull/1). `main` does not hold the app yet |
| Updates | Signed with Fireband's Ed25519 key. Copies on 0.3.9 or later update themselves. Copies on 0.3.7 or 0.3.8 will do so again from the first release after 0.3.13; until then they need Fireband Manager once |
| Windows publisher signature | None. Windows SmartScreen can warn about the download ([issue 13](https://github.com/OnyxOps/fireband-windows/issues/13)) |
| Assist | On in release builds: screen sharing through the Windows picker, and remote mouse and keyboard after approval on the PC. Clipboard and file transfer are not included |
| Not proven | No Windows build has passed the full checks since the move to this repository ([issue 3](https://github.com/OnyxOps/fireband-windows/issues/3)). Installing, upgrading and Assist have no recorded acceptance run on a real PC ([14](https://github.com/OnyxOps/fireband-windows/issues/14), [15](https://github.com/OnyxOps/fireband-windows/issues/15)) |

[Current status](docs/STATUS.md) has the details, the known limits and how to read the older documents.

## Install

Download [Fireband Manager](https://github.com/OnyxOps/fireband-windows/releases/latest/download/Fireband-Manager-x64.exe) and run it on Windows 10 or 11 (x64). It installs, repairs and replaces an older Palisade installation. The [user guide](docs/USER-GUIDE.md) covers signing in, updates, screen sharing and Assist.

## Build

Use Node.js 24 LTS, npm, Rust (the pinned `rust-toolchain.toml`), and the Visual Studio Windows C++ build tools.

```powershell
npm ci
npm run check
npm run build:manager
npm run package:win
```

`build:manager` builds the manager from `manager/`, verifies its bytes through a generated SHA-256 pin, and stages it for the desktop build. Do not change the manager source after building without rebuilding and regenerating its pin. The desktop installer is written to `out/Fireband-Setup-<version>-x64.exe`. See [Building](BUILDING.md).

See the [Fireband migration and release guide](docs/FIREBAND-MIGRATION.md) before publishing.

## Names and data kept from Palisade

This repository starts from Palisade Windows commit `eb1a42ade6733299546240d6b0532b0308e54741` (0.3.6). The Windows app ID, native protocols and executable names keep their Palisade identifiers so that existing installations stay recognizable.

Fireband has its own profile at `%APPDATA%\Fireband`, which is always kept. When the Manager replaces Palisade, it removes the old local profile, settings and cache only after it has verified the Fireband installation. Messages and files on the server are not deleted. See [Legacy replacement](docs/FIREBAND-LEGACY-REPLACEMENT.md).
