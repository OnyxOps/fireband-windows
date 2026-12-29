# Automatic updates

Current behavior, from `src/updates/updater.cjs` in 0.3.13. For the installation itself, see [the native updater](NATIVE-UPDATER.md).

## When it checks

A packaged Windows app checks at launch, every six hours while it runs, and after a wake when the last attempt is overdue. Concurrent checks share one operation. A network or signature failure updates the status without announcing an update. It retries after fifteen minutes and doubles the wait up to six hours. Shutdown clears timers and listeners and aborts pending requests.

Checks accept stable releases only, compare versions, and require the pinned Ed25519 trust, the authenticated transition history and signed download metadata (`release-v3.json`). The same or an older version is never offered. There is no fallback to an older signature format.

## What happens with an update

| Situation | Result |
| --- | --- |
| Found at launch, automatic checks and downloads on | Downloads, verifies, installs and restarts Fireband |
| Found later, automatic downloads on | Downloads and verifies, then waits for **Restart to update** |
| Automatic downloads off | Waits for **Download update** |
| **Install a ready update when I quit** on (off by default) | Installs on Quit and reopens Fireband |
| Paused for 24 hours | No automatic checks or downloads |

Every installation verifies the release again and waits for Assist cleanup and profile saving. If either fails, the restart is postponed and Fireband stays open.

The code also asks whether a screen share is active before it restarts at launch or installs on Quit. That question goes to the older capture component, which release builds leave off, so a native share or a call does not postpone the restart. [Issue 14](https://github.com/OnyxOps/fireband-windows/issues/14) tracks this requirement.

Copies on 0.3.7 and 0.3.8 accept only the `Palisade-Setup` file name and cannot take releases after 0.3.9. Run the current Fireband Manager once on them.

## Notifications and notes

A check notifies once per available version while Fireband runs. Clicking the notification opens **Settings > Updates**. **What's new** shows signed notes as plain text.

## Tests

Automated tests cover timers, retries, resume, cancellation, concurrency, authenticated offers, tampering, prereleases and downgrade suppression. Sleep and resume over several hours, and a real installed update, have no recorded test.
