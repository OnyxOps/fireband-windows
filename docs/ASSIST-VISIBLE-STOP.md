# Visible Stop while a helper controls this PC

Requirement: [issue 2](https://github.com/OnyxOps/fireband-windows/issues/2). Code:
`native/assist/src/windows/stop_control.rs`, `lifecycle.rs` and `process_input/custody.rs`.

**Not yet run on Windows.** The checks at the end are open, and remote control is not qualified until they pass.

## Why it was missing

Until 0.3.8 the helper opened a 420 x 140 window with a title bar as soon as it started, whether or not anyone was
connected, and kept it open. Fireband starts the helper with its own window, so in production it was always there. For 0.3.9, commit `b53aa71` first switched Assist off in production to be rid of its native
windows. Three minutes later `359630a` switched Assist back on and removed that window instead, along with its Stop
button. The tray menu and the shortcut stayed. Neither commit says more about the reason.

The old window also never named the helper. The session runs in the coordinator process and the window belongs to
the monitor process, but the text was passed through a variable inside the coordinator. Restoring the removed code
would have brought that fault back.

## How it works

| Question | Answer |
| --- | --- |
| Who owns the bar? | The monitor process, on the thread of the hidden Stop listener. Neither the page nor Electron nor the coordinator can hide it |
| When does it appear? | Before the monitor sends ARM to an input executor. No helper input is possible before ARM. View-only sessions never reach it |
| What if it cannot be shown? | ARM is refused (`native-stop-not-visible`), and control does not start |
| When does it go away? | When any of these is signalled: the executor's stop event, the launch-wide stop, the end of the shared source, or the exit of the executor process. The listener's 50 ms timer checks them |
| What does Stop do first? | It signals the executor's own stop event and the launch stop flag. Nothing waits for the page, the service or the network |
| Which name is shown? | The helper account of the session's signed binding. The monitor refuses unsafe characters |
| What if something hides, covers or moves it away? | The timer restores it. If that fails, control ends |

**Stop Assist** on the bar ends the whole Assist launch, like the shortcut does: every session on this PC, not only
the controlled one.

## The helper and the bar

- Presses and wheel turns over the bar are dropped before they are sent (`WindowsBackend::host_priority`). Input does
  not end, because the helper does not see the bar and may click there by accident. Releases still get through, so a drag cannot stick.
- The bar also ignores anything Windows marks as injected. Moving and collapsing need input marked as hardware. Stop
  accepts everything that is not marked as injected, so that a touch screen or an unusual device can always stop.
- Assistive technology can invoke the buttons (`BM_CLICK`). For keyboard users the shortcut is the way to stop: the
  bar never takes the focus and is not in Alt+Tab.
- `WDA_EXCLUDEFROMCAPTURE` leaves the bar out of the picture. Before Windows 10 version 2004 the helper sees it.

## Limits

- A full-screen exclusive game can cover the bar. The shortcut still works.
- The position is remembered per monitor until Fireband closes.
- In helper-only mode the first movement of the host's mouse ends control, so the bar usually goes before it can be pressed.

## Checks

`npm run test:assist-native` and `npm run test:assist-process` run the tests on Windows. The test that moves the real
pointer (`an_injected_press_does_nothing`) runs only when `CI` is set.

On 2026-12-29 the native tests ran under Wine 9, with one change to a scratch copy: Wine has no per-monitor
awareness v2, so version 1 was used. There, a pointer press Windows would call hardware dragged and collapsed the
bar and pressed Stop, and an injected one did nothing.

Open, on real Windows, while a helper holds a key and a mouse button:

- [ ] Stop ends control, releases both and removes the bar; also with the network unplugged, the page frozen and the renderer crashed
- [ ] The bar stays visible and works with Fireband minimized, in the tray or behind another window
- [ ] Right size at 100 % and 150 %; it moves when its monitor is unplugged
- [ ] The helper cannot click, drag or cover it, and does not see it
- [ ] Lock, sleep, expiry, revoke and the end of the call remove it, and it returns only after a new approval
- [ ] It stays off in a view-only session
- [ ] Narrator or NVDA reads the name and the button; high contrast is readable
