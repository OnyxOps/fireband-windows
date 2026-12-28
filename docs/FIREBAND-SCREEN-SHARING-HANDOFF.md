# Fireband for Windows screen sharing

## Available in the desktop client

The Fireband-managed picker chooses and rechecks a source before the native endpoint confirms it.
The hosted session denies generic display capture. Keep that denial in place. The Electron
permission includes a legacy display path that can bypass the picker.

The v1 bridge now distinguishes picker dismissal (`cancelled`, `picker-cancelled`) from a
source list, picker load, or provider failure (`capture-unavailable`, `failed` with `error`).
Native denial uses the existing `consent-denied` result and the `denied` reason.
A lost live source reports `failed` with `source-lost`, so older web clients can show an error
using the existing v1 failure handler.
The provider stops locally before the page receives a terminal event. The endpoint
still waits for its source fence before reporting success.

## Web integration

- **One Share screen button.** On desktop use the existing negotiated
  `palisade.assist.native` v1 capture feature. Call `capture.start({ operation, room })`, publish
  the owned video stream with the existing encrypted VoiceApi workflow, and bind its returned SID
  with `capture.bind({ operation, trackSid })`. Preserve `capture.cancel` and `capture.stop`.
  Keep browser capture on browsers. For desktop clients without native capture, display
  “Screen sharing is unavailable in this Windows build” and do not call generic display capture.
  Run the existing adapter fixtures and add cases for desktop with and without the capability,
  explicit cancellation, failed provider, source disappearance, and stale operation events.
- **Direct calls.** The native `capture.start` handler accepts a room ID and binds it to the
  operation. It does not require a voice-channel room type. Connect the adapter to the active
  direct-call room and use that call's VoiceApi and media permission. Keep one adapter per
  active call across view changes. Exercise denial, direct-call end, and room switching before
  advertising the capability. The direct-call path has not been exercised end to end.
- **Capability state.** v1 supports `capture.status` for an operation and the negotiated
  `features.capture` Boolean. A future capability response should negotiate its version before
  adding bare fields to the strict v1 wire format. Proposed screen sharing capability states
  are `available`, `starting`, `unavailable`, and `update-required`, with bounded reason
  codes `endpoint-starting`, `endpoint-unavailable`, and `capture-version-required`.
  Until both clients implement negotiation, use the existing Boolean and v1 errors. Add fixtures
  showing unknown versions fall back to v1 and malformed replies cannot enable capture.
- **Quality, sound, and geometry.** The current provider is video only with a 30 fps ceiling.
  A future negotiated version should carry requested `maxWidth`, `maxHeight`, `maxFps`, and
  `shareSystemAudio`, and return measured `width`, `height`, `fps`, `sourceKind`, and
  `audioStatus`. Keep physical origin, DPI scale and rotation in the trusted desktop process
  unless a consumer needs them. Clamp to 2560×1440 at 60 fps and never upscale. Until the provider
  implements process-excluding audio, show “System sound is unavailable in this Windows build.”
  Test that older clients stay video only and a missing source never falls back to another display.

Minimize and hide still stop capture because the guardian-owned sharing indicator required for
background capture is outside the Electron-only scope. Source loss, lock, sleep, sign-out,
renderer failure, and quit retain their existing teardown paths. Nothing here alters remote
control permissions, native consent, or enrollment. Physical multimonitor, game, and encrypted
cross-client acceptance remain open.
