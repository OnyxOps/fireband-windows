# Automatic updates

Current behavior, from `src/updates/updater.cjs`. What changed after 0.3.13 is marked. For the installation itself, see [the native updater](NATIVE-UPDATER.md).

## When it checks

A packaged Windows app checks at launch, every six hours while it runs, and after a wake when the last attempt is overdue. Concurrent checks share one operation. A network or signature failure updates the status without announcing an update. It retries after fifteen minutes and doubles the wait up to six hours. Shutdown clears timers and listeners and aborts pending requests.

Checks accept stable releases only, compare versions, and require the pinned Ed25519 trust, the authenticated transition history and signed download metadata (`release-v3.json`). The same or an older version is never offered. There is no fallback to an older signature format.

## What happens with an update

| Situation | Result |
| --- | --- |
| Found at launch, automatic checks and downloads on | Downloads, verifies, installs and restarts Fireband, unless you are busy (see below) |
| Found later, automatic downloads on | Downloads and verifies, then waits for **Restart to update** |
| Automatic downloads off | Waits for **Download update** |
| **Install a ready update when I quit** on (off by default) | Installs on Quit and reopens Fireband |
| Paused for 24 hours | No automatic checks or downloads |

Every installation verifies the release again and waits for Assist cleanup and profile saving. If either fails, the restart is postponed and Fireband stays open.

### Calls, screen shares and Assist

From the first release after 0.3.13, no update installs by itself while a call rings, connects or runs, while a screen is shared, or while an Assist connection is open. This covers the restart at launch and **Install a ready update when I quit**. It is checked before the download, after it, and once more after the release is verified again, just before Assist is closed.

The restart at launch is also skipped once a call or the microphone has been used since Fireband started, even if the call is over. The update then waits for **Restart to update**, for Quit if that setting is on, or for the next launch. A click on **Restart to update** is never held back.

The app learns about calls in two ways (`src/call-activity.cjs`):

- The isolated preload reports yes or no from the call controls the hosted page shows: `.voice-strip[data-phase]`, the "Disconnect from voice" button and `.call-overlay .call-card`. If the web app renames these, update `src/chat-notifications-preload.cjs` and its smoke test.
- The permission handler notes that a microphone request was granted. This does not depend on the page's markup.

In 0.3.13 and earlier, neither a call nor a native share holds back these restarts. Refusing to install during a call, a share or an Assist session still has to be proven on Windows ([issue 14](https://github.com/OnyxOps/fireband-windows/issues/14)).

### Copies on 0.3.7 and 0.3.8

These copies accept only the `Palisade-Setup` file name and always look at the newest release, so they cannot take 0.3.10 to 0.3.13. Releases after 0.3.13 sign that name and publish the same installer under both names, so these copies can update themselves again. Until such a release is out, run the current Fireband Manager once on them.

## Notifications and notes

A check notifies once per available version while Fireband runs. Clicking the notification opens **Settings > Updates**. **What's new** shows signed notes as plain text.

## Tests

Automated tests cover calls that start before or during preparation, timers, retries, resume, cancellation, concurrency, authenticated offers, tampering, prereleases and downgrade suppression. Sleep and resume over several hours, and a real installed update, have no recorded test.
