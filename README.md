# Fireband for Windows

Fireband's Windows desktop app opens **https://chat.fireband.app**. Source, support and releases live in [OnyxOps/fireband-windows](https://github.com/OnyxOps/fireband-windows).

This migration starts from Palisade Windows commit `eb1a42ade6733299546240d6b0532b0308e54741` (0.3.6). The desktop candidate is **0.3.7**; the recovered and updated setup manager is **1.0.2**. Existing update verification, native process protections and default-off Assist gates are retained.

## Build

Use Node.js 24 LTS, npm, Rust (the pinned rust-toolchain.toml), and the Visual Studio Windows C++ build tools.

```powershell
npm ci
npm run check
npm run build:manager
npm run package:win
```

`build:manager` builds the manager from `manager/`, verifies its bytes through a generated SHA-256 pin, and stages it for the desktop build. Do not change the manager source after building without rebuilding and regenerating its pin.

See [Fireband migration and release guide](docs/FIREBAND-MIGRATION.md) before publishing. The Windows app ID, native protocols and executable names retain their existing identifiers. Fireband stores its local profile separately. The setup release asset also remains `Palisade-Setup-<version>-x64.exe` so the authenticated native update contract stays compatible.

No release has been published or installed by this migration. Public release qualification requires Windows installation/upgrade/relaunch/session-preservation testing and configured signing credentials. Assist remains disabled.

## Local-data policy update

Legacy Palisade replacement now removes old local profiles, settings and cache only after the Fireband install is verified. Fireband has its own profile at `%APPDATA%\Fireband`, which is always retained. Server-side messages and files are not deleted. See [Legacy replacement](docs/FIREBAND-LEGACY-REPLACEMENT.md).
