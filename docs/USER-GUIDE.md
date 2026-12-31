# Fireband for Windows guide

For version 0.3.13. See [current status](STATUS.md) for known limits.

## Installation

1. Download [Fireband Manager](https://github.com/OnyxOps/fireband-windows/releases/latest/download/Fireband-Manager-x64.exe) from the project's GitHub Releases page.
2. Run it on Windows 10 or 11 (x64) and choose the install action. Windows can ask for administrator permission. The programs have no Windows publisher signature yet, so SmartScreen can show a warning.
3. Open Fireband from the Start menu.
4. Sign in and verify this device in Fireband from a device you already trust.

Fireband installs to `C:\Program Files (x86)\Fireband` unless you choose another folder. A desktop installation creates its own Matrix device. Keep your recovery information available before removing an older device or clearing the app profile.

If the Manager finds Palisade, its main action becomes **Replace Palisade with Fireband**. It removes the old local Palisade profile, settings and cache after it has verified the Fireband installation. Messages and files on the server stay. Sign in again in Fireband afterwards. See [Legacy replacement](FIREBAND-LEGACY-REPLACEMENT.md).

Search for **Fireband** in Start, then use **Pin to Start** or **Pin to taskbar** in the Windows context menu. You can also right-click the running app's taskbar button and pin it there. Windows may take a short time to refresh Search after an installation. If the Start entry is missing, run the Manager again and choose repair. Do not clear your profile or the Windows Search database.

## Updating

Fireband checks for signed stable releases when it opens, every six hours while it runs, and after waking if a check is overdue. After a network failure it tries again, with a longer delay each time.

- **An update found when Fireband opens** is downloaded, verified and installed, and Fireband restarts by itself. In versions after 0.3.13 it does not restart once you have joined a call, or while you share your screen or use Assist. The update then waits for **Restart to update** or the next time you open Fireband.
- **An update found later** is downloaded in the background. Open **Settings > Updates** and choose **Restart to update** when it suits you.

Version 0.3.13 and earlier do not hold back that restart for a call or a screen share. To decide yourself, turn off **Download updates in the background** or **Check for updates automatically**. **Pause for 24 hours** postpones both, **Check now** checks at once and **Cancel download** stops a running download. **Install a ready update when I quit** is optional and off by default.

Before an update restarts Fireband, the app verifies the release again, ends any Assist session and saves your profile. If that does not finish, the restart is postponed and Fireband stays open.

**What's new** shows signed release notes, and keeps the ones it has verified for offline reading. When notes are missing or fail verification, it says so.

**Copies on 0.3.7 or 0.3.8** cannot install 0.3.13 by themselves. They can update again from the next release. To update now, download and run the current Fireband Manager once. Palisade copies also need the Manager.

Use **Open Update Manager** under **Settings > Updates > Having trouble updating?** to inspect or repair an installation. Fireband asks before it closes. If the Manager cannot open, Fireband stays running; download the Manager from GitHub Releases instead. Do not clear the profile to fix an update.

If an update fails verification, the current version stays installed. Do not get installers from an unrelated website. See [signing and recovery](UPDATE-SIGNING.md).

## Window, tray and quitting

The gear before the minimize button opens **Settings**. Drag the top edge to move the window. Press Alt for the application menu.

New profiles keep Fireband running in the tray when you close the window. Minimizing keeps the window on the taskbar. Change **Keep Fireband in the system tray** under **Settings > General**. With that option off, closing the window quits Fireband. Click the tray icon to reopen a closed window.

Use **Quit Fireband** in the tray menu or Ctrl+Q to exit completely. Fireband ends Assist and saves your profile first. If either takes too long, Quit still closes the app.

**Open Fireband when Windows starts** is under **Settings > General** and off by default. Ctrl+R reloads the app after asking, because calls and sharing can disconnect.

## Settings

| Page | Contents |
| --- | --- |
| General | Start with Windows, tray |
| Notifications & permissions | Test notification, Windows notification and microphone settings |
| Keybinds | Shortcut for the device-permissions page |
| Updates | Check, download, restart, pause, automatic updates, installation history, repair |
| What's new | Signed release notes |
| About & support | Versions, Assist status, reload, troubleshooting information, support links |
| Account & workspaces | Where to find those settings in the app itself |

These settings apply to this PC only and take effect at once. Escape closes Settings. Arrow keys, Home and End move between pages.

The keyboard shortcut for device permissions is **Ctrl+Shift+D** while the Fireband page is focused. Under **Keybinds** you can record another one, clear it or reset it. Shortcuts that work in the background are optional and off by default. Shortcuts for mute, deafen, camera, volume and push-to-talk are not available in the Windows settings. See [media controls](MEDIA-CONTROLS.md).

## Notifications, microphone, camera and clipboard

Windows notification settings and your Fireband channel preferences both affect notifications. Use **Send test notification** in **Settings > Notifications & permissions** to check them. Windows can hold back banners during Do Not Disturb. Notifications never contain message text, and bursts are limited to one every five seconds.

The tray icon changes while you have unread messages, and the taskbar button flashes when new ones arrive and Fireband is not focused. Reading the messages clears both. Fireband cannot notify you about messages the app marks as read immediately.

Voice needs microphone permission in Windows. The camera is blocked in the Windows app. Copy buttons can write text to the clipboard; the app cannot read your clipboard.

## Share your screen

1. Join a voice channel and choose **Share screen**.
2. Pick a screen or window.
3. Confirm the selection in the Windows prompt.

Sharing sends video only, without system sound, at up to 30 frames per second. Stop with **Stop sharing** in the call or in the Fireband tray menu. Sharing in direct calls has not been proven yet ([issue 7](https://github.com/OnyxOps/fireband-windows/issues/7)).

**Keep the Fireband window open while you share.** Minimizing it or closing it to the tray ends the share. So do locking the PC, sleep, and connecting, removing or changing a display. If the picker or capture fails, or the shared window disappears, Fireband shows an error. Closing the picker just cancels.

## Let someone control this PC (Assist)

Assist is experimental. It is on in release builds, and has not been through a recorded test on physical PCs or an independent review. Only allow someone you trust.

A helper who watches your share can ask to use your mouse and keyboard. Nothing happens until you allow it in a Windows prompt on your PC. The prompt names the person, their device, what they ask for and when the permission ends. Accepting a call or sharing your screen does not give control.

After you allow it, choose how to work together:

- **Let us both use the mouse and keyboard.** Your own input does not end the helper's control. While you use them, the helper's input waits.
- **Only the helper.** Control ends as soon as you touch your mouse or keyboard. This is the default.

**To stop at any time**, right-click the Fireband tray icon and choose **Stop Assist**, or press **Ctrl+Alt+Shift+F10**. Nothing outside the Fireband window shows that a helper has control, and Windows 11 can hide the tray icon behind the arrow, so find it before you start. Control also ends when the share ends, the permission expires or you lock the PC. The helper cannot act on the lock screen or on Windows administrator prompts.

Sending clipboard text, images or files through the Windows app is not included in release builds.

Settings > About & support shows the current Assist status. In 0.3.13 that page also says remote control is not enabled in the standard Windows app. That is wrong, and later versions no longer say it.

If sharing is unavailable, check the Assist status there. **Native endpoint unavailable** or **Cleanup failed** means the helper did not start. Quit Fireband and open it again. Calls and messages work without it.

## When Fireband closes unexpectedly

After a recorded crash, or several unexpected closes within a few minutes, Fireband offers to report it when it opens again. Choose **Report the problem** to tell the team what happened, or **Not now** to carry on. A single unexplained close, such as a power cut, does not interrupt you.

Fireband notes crashes on your PC: which part stopped, why, and the version. It sends that short summary only if you allowed crash reports in **Account and security → My bug reports → Diagnostics settings**, or if you attach it to a bug report yourself after reviewing it. It never sends messages, files or memory contents. Unsent summaries are deleted after 14 days. To clear them now, quit Fireband and delete the `diagnostics` and `Crashpad` folders in `%APPDATA%\Fireband`.

To report any other problem, use **Account and security → Report a bug**.

## Security and recovery

Closing or uninstalling Fireband does not end your session. Sign out in Fireband, or remove the device from another trusted session. Local session and encryption data stays in the Fireband profile at `%APPDATA%\Fireband`. It has no separate TPM-backed protection.

If messages cannot be decrypted or device verification fails, use the security and recovery steps in Fireband before clearing local app data.
