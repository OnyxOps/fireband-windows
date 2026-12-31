# Current status

Checked on 2026-12-29 against the source at `7e87d00` (0.3.13), the published release files and the workflow history of this repository. When another document disagrees with this page, this page is newer.

## Releases

| Version | Published | Manager | Main change |
| --- | --- | --- | --- |
| [0.3.13](https://github.com/OnyxOps/fireband-windows/releases/tag/v0.3.13) | 2026-12-22 | 1.0.5 | Errors when screen sharing cannot start or loses its source |
| [0.3.12](https://github.com/OnyxOps/fireband-windows/releases/tag/v0.3.12) | 2026-12-20 | 1.0.5 | Minimized window stays on the taskbar |
| [0.3.11](https://github.com/OnyxOps/fireband-windows/releases/tag/v0.3.11) | 2026-12-13 | 1.0.5 | No crash prompt after a normal Windows shutdown |
| [0.3.10](https://github.com/OnyxOps/fireband-windows/releases/tag/v0.3.10) | 2026-12-13 | 1.0.5 | Copy buttons can write to the clipboard |
| [0.3.9](https://github.com/OnyxOps/fireband-windows/releases/tag/v0.3.9) | 2026-12-13 | 1.0.5 | Restarts by itself for an update found at launch; floating Stop window removed |
| [0.3.8](https://github.com/OnyxOps/fireband-windows/releases/tag/v0.3.8) | 2026-12-13 | 1.0.4 | Opens chat.fireband.app; silent setup |
| [0.3.7](https://github.com/OnyxOps/fireband-windows/releases/tag/v0.3.7) | 2026-12-12 | 1.0.3 | First Fireband release and new update signing key |

`msix-test-v0.3.11` is a test package with its own identity, not a release for daily use. See [MSIX test](MSIX-TEST.md).

The published 0.3.13 files were checked: the installer matches `SHA256SUMS`, all three update manifests verify against `assets/update-public-key.pem`, and the packaged `main.cjs`, Settings page and Assist build policy match the tagged source. The installer, app, Manager and helper programs carry no Authenticode signature.

## Assist

Assist has been on in every published Fireband release, starting with 0.3.7. The owner decided this on 2026-12-08, ahead of review and testing on physical PCs.

| Part | In release builds |
| --- | --- |
| Native helper | Included and started with the app (`src/assist/build-policy.cjs`) |
| Screen and window sharing | On, through the Fireband picker and a Windows confirmation. Video only, up to 30 frames per second |
| Remote mouse and keyboard | On. Each session needs a separate approval on the PC |
| Shared control | On. The person at the PC chooses between shared use and helper-only |
| Clipboard text, images and files | Not compiled in ([issue 12](https://github.com/OnyxOps/fireband-windows/issues/12)) |
| Generic browser screen capture and camera | Blocked |

The older `palisade.assist.bridge` v1 description still answers "unavailable" and "absent". That is expected: the native bridge carries the working features, and the description bridge grants nothing.

### Known limits

- Nothing on screen outside Fireband shows that a helper has control. Stop with **Stop Assist** in the tray menu or Ctrl+Alt+Shift+F10 ([issue 2](https://github.com/OnyxOps/fireband-windows/issues/2)).
- Minimizing Fireband or closing it to the tray ends a screen share ([issue 4](https://github.com/OnyxOps/fireband-windows/issues/4)).
- The helper is not told whether control is shared or helper-only ([issue 11](https://github.com/OnyxOps/fireband-windows/issues/11)).
- Settings > About & support in 0.3.13 still says remote control is not enabled in the standard Windows app. That is wrong. It is corrected in the source and ships with the next release.

## Updates

- The app checks at launch, every six hours and after waking if a check is overdue.
- With automatic checks and downloads on, an update found at launch is downloaded, verified and installed, and Fireband restarts by itself. The Settings text in 0.3.13 saying a download does not restart Fireband is not accurate for that case; the next release corrects it.
- An update found later is downloaded and waits for **Restart to update**.
- In 0.3.13, a native share or a call does not hold back that restart. The source now does, for calls, shares and Assist ([how](AUTOMATIC-UPDATES.md#calls-screen-shares-and-assist)). It ships with the next release and is not yet proven on Windows ([issue 14](https://github.com/OnyxOps/fireband-windows/issues/14)).
- Copies on 0.3.7 and 0.3.8 cannot take the current release by themselves. They accept only the old `Palisade-Setup` file name, which was last published with 0.3.9, and they always look at the newest release. The next release is signed under that name again, so they can then update themselves. Until then, run the current Fireband Manager once.

## What has not been proven

- **No passing Windows run.** Every workflow run in this repository failed. The last one was on 2026-12-13 for `af45be4`, in "Verify packaged controls and permission boundaries". `d70674e` corrects the window title that test looks for, but nothing has run since, so 0.3.10 to 0.3.13 have no Windows run at all ([issue 3](https://github.com/OnyxOps/fireband-windows/issues/3)).
- **Releases did not come from the release workflow.** Its runs for 0.3.7, 0.3.8 and 0.3.9 failed, and it has not run for later versions. It also requires an Authenticode signature, which no published build has.
- **No recorded real-PC acceptance** for install, upgrade and rollback ([issue 14](https://github.com/OnyxOps/fireband-windows/issues/14)) or for the 37 Assist cases ([issue 15](https://github.com/OnyxOps/fireband-windows/issues/15)).
- The JavaScript tests pass on Linux for `7e87d00`: 341 of 341 on 2026-12-29. They do not replace a Windows run.

The full list of open work is in the [issues](https://github.com/OnyxOps/fireband-windows/issues).

## Reading the older documents

- Pages with a date or a phase in their title, and everything in `docs/evidence/` and `docs/assist-final-8/`, record the state on their date. "Disabled", "inactive" and "no release" there describe the builds of that time.
- `docs/RELEASE-0.2.x.md` and `docs/RELEASE-0.3.0.md` to `0.3.6.md` describe Palisade releases made before this repository existed.
- Issue numbers and workflow runs in documents from before 2026-12-11 belong to the former `cortezdemartino/palisade-windows` repository. The same numbers here are different issues.
