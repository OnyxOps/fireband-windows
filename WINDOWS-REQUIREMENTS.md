# Fireband for Windows: requirements

Updated December 26, 2026.

All 16 requirements are open, and nothing below has been run on Windows yet. Each one has its own
[issue](https://github.com/OnyxOps/fireband-windows/issues), which holds the full text and says when it is done. They come from
reading the source of version 0.3.13 (`7e87d00`) on December 24, 2026.

## Order of work

The first two come before everything else: one blocks remote control, the other blocks any release.

| Issue                                                        | Requirement                                                                       | Priority                        | What the web app does afterwards                                 |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------- | ------------------------------- | ---------------------------------------------------------------- |
| [#2](https://github.com/OnyxOps/fireband-windows/issues/2)   | Assist: always-visible Stop while a helper controls this PC                       | First: blocks remote control    | Nothing                                                          |
| [#3](https://github.com/OnyxOps/fireband-windows/issues/3)   | Release checks: get a passing Windows build and test run                          | First: blocks any release claim | Nothing                                                          |
| [#15](https://github.com/OnyxOps/fireband-windows/issues/15) | Run the real-Windows acceptance cases                                             | P0                              | Nothing                                                          |
| [#8](https://github.com/OnyxOps/fireband-windows/issues/8)   | Several monitors with different scaling: capture and control stay accurate        | P0                              | Nothing                                                          |
| [#14](https://github.com/OnyxOps/fireband-windows/issues/14) | Prove install, upgrade, rollback and signed automatic update on Windows           | P0                              | Nothing                                                          |
| [#13](https://github.com/OnyxOps/fireband-windows/issues/13) | Code signing: Authenticode signature on the installer and programs                | P0                              | Nothing                                                          |
| [#12](https://github.com/OnyxOps/fireband-windows/issues/12) | Assist: qualify clipboard and file transfer before production builds include them | P0                              | Show only what the production build offers                       |
| [#11](https://github.com/OnyxOps/fireband-windows/issues/11) | Assist: tell the helper whether control is shared or helper-only                  | P0                              | Show the host's real choice once it is sent                      |
| [#10](https://github.com/OnyxOps/fireband-windows/issues/10) | Assist endpoint: recover from a failed start or cleanup                           | P0                              | Nothing                                                          |
| [#4](https://github.com/OnyxOps/fireband-windows/issues/4)   | Screen sharing: keep an ordinary share running while Fireband is minimized        | P0                              | Nothing                                                          |
| [#5](https://github.com/OnyxOps/fireband-windows/issues/5)   | Screen sharing: honour the chosen size and frame rate, up to 1440p60              | P0                              | Send the chosen size and rate once the desktop app can take them |
| [#6](https://github.com/OnyxOps/fireband-windows/issues/6)   | Screen sharing: share system sound without echoing the call                       | P0                              | Offer sound on the desktop route once it exists                  |
| [#7](https://github.com/OnyxOps/fireband-windows/issues/7)   | Screen sharing: say why sharing is unavailable, and prove sharing in direct calls | P0                              | Read the new states; the share path for direct calls is ready    |
| [#9](https://github.com/OnyxOps/fireband-windows/issues/9)   | Camera: allow it in the Windows app, with a clear switch                          | P0                              | Show the desktop's reason when the camera is blocked             |
| [#16](https://github.com/OnyxOps/fireband-windows/issues/16) | Calls: report an unplugged microphone or headset and never switch silently        | P0, after the others            | Nothing                                                          |
| [#17](https://github.com/OnyxOps/fireband-windows/issues/17) | Calls: small always-on-top call window                                            | Optional                        | Nothing                                                          |
| [#21](https://github.com/OnyxOps/fireband-windows/issues/21) | DevSpace: confirm that running a snippet works in the Windows app                 | P3                              | Nothing                                                          |
| [#22](https://github.com/OnyxOps/fireband-windows/issues/22) | Drive: confirm uploading, previews and saving files in the Windows app            | P3                              | Nothing                                                          |

## Keeping this current

- New requirement: search the open and closed issues first, open one if none exists, then add a row here.
- This repository is public. Leave out credentials, account names, addresses, personal paths and anything about the production
  setup.
- When a release closes an issue, note the version in its row.
- Not listed: system-wide call shortcuts, which 0.3.13 already has, and joining the migration branch to `main`, which is open as
  pull request [#1](https://github.com/OnyxOps/fireband-windows/pull/1).
