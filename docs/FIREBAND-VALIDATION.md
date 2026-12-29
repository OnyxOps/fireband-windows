# Fireband migration validation

> **Record of 2026-12-11, before the first release.** The candidate was later published as 0.3.7 with
> Manager 1.0.3, and 0.3.13 is current. "Production Assist remains disabled" below was not correct for
> the source: `src/assist/build-policy.cjs` already enabled it. See [current status](STATUS.md).

Local checks on 2026-12-11:

- 324 JavaScript tests passed using Node.js 24, plus the frozen Assist extension sync check and entry-point syntax checks.
- Manager runtime syntax checked recursively; the packaged Manager ASAR matched all runtime source files.
- Native updater: 26 tests passed.
- Native Assist: 352 tests passed across unit, custody, stop-race and arbitration suites. Production Assist remains disabled.
- Both native projects formatted with the pinned Rust toolchain.

The local manager is unsigned at the Windows publisher level. Release metadata signatures remain mandatory and are verified using the established public key and authenticated transition history. No private signing key was used and no release was published. Installed-upgrade/session acceptance and a real service-login test are pending.

Local Windows packaging completed for both candidates. Packaged updater source/trust/helper integrity and Assist package checks passed. Output: manager/dist/Fireband-Manager-1.0.2-x64.exe and out/Palisade-Setup-0.3.7-x64.exe (internal compatible setup engine). Remote Windows CI was pending at handoff.
