# Legacy replacement and local-data cleanup

When the manager identifies Palisade by its executable product metadata, its primary action becomes Replace Palisade with Fireband. The replacement confirmation explains the local-data deletion. There is no separate manual-uninstall step: the verified installer engine uses the existing app identity to uninstall the old application and install Fireband in the sibling Fireband application folder. Existing Fireband application files may be repaired; unrelated nonempty folders are refused.

The manager checks that the old app is closed, verifies the package before running it, then verifies the new executable's version and Fireband product identity. If the old executable is still present in a different installation folder, cleanup stops. The manager removes old local data only after these checks succeed.

Only these exact current-user local directories can be removed:

- `%APPDATA%\Palisade`
- `%LOCALAPPDATA%\Palisade`
- `%LOCALAPPDATA%\Palisade-Updates-v1`

All targets and ancestors are checked before any deletion. Junctions, links, unexpected files and invalid roots are refused. Paths from registry records are never used for recursive data deletion. This removes old local login/session data, settings and caches. It does not delete messages or attachments from the server or touch Downloads, Documents or unrelated files.

Fireband stages native updates separately under `%LOCALAPPDATA%\Fireband-Updates-v1` and stores its profile under `%APPDATA%\Fireband`. Existing Fireband data in that folder is always kept. A migration starts with Fireband's own local profile; sign in again if it has no existing session. Desktop updates continue to keep Fireband data (`deleteAppDataOnUninstall` remains false).

If a verified installation finishes but an old data folder is locked, cleanup remains pending and retries on the manager's next launch after the installed Fireband version and identity are verified again and the old executable is checked. An incomplete, wrong-version or legacy installation does not authorize cleanup. No deletion is attempted on a canceled or failed install.

Verification: JavaScript regression tests cover legacy versus Fireband executable identity, fixed cleanup targets, junction refusal before any deletion, and cleanup persistence/recovery. The replacement has shipped since 0.3.7 without a recorded test on a disposable Windows installation; that test is still needed ([issue 14](https://github.com/OnyxOps/fireband-windows/issues/14)). Do not test deletion against a person's live account data.

The manager lists the final destination before installation. For a detected legacy installation it uses a sibling Fireband folder, or an existing Fireband folder when one is available. A selected parent folder for a fresh installation receives a Fireband subfolder. If registered Palisade copies exist in both the current-user and all-users scopes, the manager selects the all-users installer so Windows setup can remove both registered copies. Cleanup checks every detected legacy executable before removing old data. An unregistered copy that Windows setup cannot uninstall is reported and blocks data cleanup.

Running setup directly also redirects a registered Palisade destination to the sibling Fireband folder. Setup refuses an automatic redirect into an occupied destination.
