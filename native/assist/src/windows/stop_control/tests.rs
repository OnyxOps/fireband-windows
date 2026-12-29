use super::*;
use crate::{
    executor::{Backend, Source},
    input::{Action, Ledger},
    windows::{input::WindowsBackend, lifecycle::NativeStop},
};
use std::{
    sync::atomic::{AtomicBool, Ordering},
    thread,
    time::{Duration, Instant},
};

const HELPER: &str = "@helper:example.test";

struct Shown {
    surface: NativeStop,
    launch: Arc<AtomicBool>,
    stop: Arc<StopEvent>,
    /// Stands for the global stop, the source and the executor process.
    other: Arc<StopEvent>,
}
fn control(shared: bool, stop: &Arc<StopEvent>, other: &StopEvent) -> Control {
    Control {
        helper: HELPER.into(),
        shared,
        origin: (0, 0),
        stop: stop.clone(),
        ends: vec![stop.reader().unwrap(), other.reader().unwrap()],
    }
}
impl Shown {
    fn new(shared: bool) -> Self {
        let launch = Arc::new(AtomicBool::new(false));
        let surface = NativeStop::start(launch.clone(), true).unwrap();
        assert_eq!(surface.bar_window(), 0);
        let stop = Arc::new(StopEvent::new().unwrap());
        let other = Arc::new(StopEvent::new().unwrap());
        surface
            .control()
            .show(control(shared, &stop, &other))
            .unwrap();
        let shown = Self {
            surface,
            launch,
            stop,
            other,
        };
        assert_ne!(unsafe { IsWindowVisible(shown.bar()) }, 0);
        assert_ne!(unsafe { IsWindowVisible(shown.button(STOP)) }, 0);
        shown
    }
    fn bar(&self) -> HWND {
        self.surface.bar_window() as HWND
    }
    fn button(&self, id: usize) -> HWND {
        unsafe { GetDlgItem(self.bar(), id as i32) }
    }
    fn size(&self) -> (i32, i32) {
        let at = rect_of(self.bar());
        (at.right - at.left, at.bottom - at.top)
    }
    fn stopped(&self) -> bool {
        signalled(&self.stop)
    }
}
fn signalled(event: &StopEvent) -> bool {
    unsafe { WaitForSingleObject(event.handle_for_query(), 0) == WAIT_OBJECT_0 }
}
fn rect_of(window: HWND) -> RECT {
    let mut at = unsafe { zeroed() };
    unsafe { GetWindowRect(window, &mut at) };
    at
}
fn title(window: HWND) -> String {
    let mut text = [0u16; 256];
    let length = unsafe { GetWindowTextW(window, text.as_mut_ptr(), 256) };
    String::from_utf16_lossy(&text[..length as usize])
}
fn until(condition: impl Fn() -> bool) -> bool {
    let end = Instant::now() + Duration::from_secs(2);
    while !condition() {
        if Instant::now() > end {
            return false;
        }
        thread::sleep(Duration::from_millis(5));
    }
    true
}

#[test]
fn shared_control_indicator_follows_runtime_flags_and_hides_on_every_end() {
    for (shared, sentence) in [
        (
            true,
            "@helper:example.test is controlling this PC with you.",
        ),
        (false, "@helper:example.test is controlling this PC."),
    ] {
        // The executor's own stop, any other end, and the launch-wide stop.
        for end in 0..3 {
            let shown = Shown::new(shared);
            assert_eq!(title(shown.bar()), sentence);
            assert_eq!(
                title(shown.button(STOP)),
                format!("Stop Assist, {sentence} Ctrl+Alt+Shift+F10")
            );
            let bar = shown.bar();
            match end {
                0 => shown.stop.revoke().unwrap(),
                1 => shown.other.revoke().unwrap(),
                _ => shown.launch.store(true, Ordering::SeqCst),
            }
            assert!(until(|| unsafe { IsWindow(bar) } == 0));
            assert_eq!(shown.launch.load(Ordering::SeqCst), end == 2);
        }
    }
}
#[test]
fn an_ended_control_leaves_the_listener_ready_for_the_next_approval() {
    let shown = Shown::new(true);
    shown.other.revoke().unwrap();
    assert!(until(|| shown.bar().is_null()));
    // Nothing brings it back by itself.
    thread::sleep(Duration::from_millis(150));
    assert!(shown.bar().is_null());
    let (stop, other) = (
        Arc::new(StopEvent::new().unwrap()),
        StopEvent::new().unwrap(),
    );
    shown
        .surface
        .control()
        .show(control(false, &stop, &other))
        .unwrap();
    assert_ne!(unsafe { IsWindowVisible(shown.bar()) }, 0);
}
/// Also run by scripts/test-assist-features.cjs with a hidden startup, because
/// Electron starts the helper that way and Windows then hides the first window.
#[test]
fn hidden_startup_cannot_hide_required_owned_controls() {
    if std::env::var_os("PALISADE_UI_HIDDEN_FIXTURE").is_some() {
        unsafe {
            let mut startup: STARTUPINFOW = zeroed();
            GetStartupInfoW(&mut startup);
            assert_ne!(startup.dwFlags & STARTF_USESHOWWINDOW, 0);
            assert_eq!(startup.wShowWindow, SW_HIDE as u16);
        }
    }
    let shown = Shown::new(false);
    let style = unsafe { GetWindowLongPtrW(shown.bar(), GWL_EXSTYLE) } as u32;
    for flag in [WS_EX_TOPMOST, WS_EX_TOOLWINDOW, WS_EX_NOACTIVATE] {
        assert_ne!(style & flag, 0);
    }
    assert_ne!(unsafe { GetForegroundWindow() }, shown.bar());
}
#[test]
fn stop_button_and_close_end_input_directly() {
    for close in [false, true] {
        let shown = Shown::new(true);
        let bar = shown.bar();
        unsafe {
            if close {
                PostMessageW(bar, WM_CLOSE, 0, 0);
            } else {
                PostMessageW(shown.button(STOP), BM_CLICK, 0, 0);
            }
        }
        // The executor's event itself, not only the flag that others poll.
        assert!(until(|| shown.stopped()));
        assert!(until(|| shown.launch.load(Ordering::SeqCst)));
        assert!(until(|| unsafe { IsWindow(bar) } == 0));
    }
}
#[test]
fn control_does_not_start_when_the_window_cannot_be_shown() {
    // The control had already ended.
    let launch = Arc::new(AtomicBool::new(false));
    let surface = NativeStop::start(launch.clone(), true).unwrap();
    let stop = Arc::new(StopEvent::new().unwrap());
    let other = StopEvent::new().unwrap();
    other.revoke().unwrap();
    assert_eq!(
        surface.control().show(control(true, &stop, &other)),
        Err("native-stop-not-visible")
    );
    assert!(signalled(&stop));
    assert_eq!(surface.bar_window(), 0);
    // The Stop thread is gone.
    let stop = Arc::new(StopEvent::new().unwrap());
    let other = StopEvent::new().unwrap();
    let handle = surface.control();
    drop(surface);
    assert_eq!(
        handle.show(control(true, &stop, &other)),
        Err("native-stop-not-visible")
    );
    assert!(signalled(&stop));
}
#[test]
fn collapsing_keeps_a_visible_stop() {
    let shown = Shown::new(true);
    let full = shown.size();
    unsafe { SendMessageW(shown.button(TOGGLE), BM_CLICK, 0, 0) };
    let small = shown.size();
    assert!(small.0 < full.0 && small.1 < full.1);
    assert_ne!(unsafe { IsWindowVisible(shown.button(STOP)) }, 0);
    let (bar, stop) = (rect_of(shown.bar()), rect_of(shown.button(STOP)));
    assert!(inside(bar, stop) && stop.right > stop.left && stop.bottom > stop.top);
    unsafe { SendMessageW(shown.button(TOGGLE), BM_CLICK, 0, 0) };
    assert_eq!(shown.size(), full);
    assert!(!shown.stopped());
}
#[test]
fn a_bar_hidden_or_moved_off_every_monitor_comes_back() {
    let shown = Shown::new(true);
    let bar = shown.bar();
    let home = rect_of(bar);
    unsafe { ShowWindow(bar, SW_HIDE) };
    assert!(until(|| unsafe { IsWindowVisible(bar) } != 0));
    unsafe {
        SetWindowPos(
            bar,
            ptr::null_mut(),
            30_000,
            30_000,
            0,
            0,
            SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
        )
    };
    assert!(until(|| {
        let at = rect_of(bar);
        (at.left, at.top) == (home.left, home.top)
    }));
    assert!(!shown.stopped());
}
#[test]
fn placement_stays_inside_and_returns_when_a_monitor_is_gone() {
    let main = rect(0, 0, 1920, 1040);
    let left = rect(-2560, -200, 0, 1240);
    let size = (320, 56);
    assert_eq!(place(main, size, None), (800, 0));
    assert_eq!(place(left, size, None), (-1440, -200));
    // Remembered on the large monitor, then used on a smaller one.
    assert_eq!(place(left, size, Some((100, 50))), (-2460, -150));
    assert_eq!(place(main, size, Some((2400, 1400))), (1600, 984));
    assert_eq!(place(main, size, Some((-50, -50))), (0, 0));
    // A monitor that is no longer there falls back to the primary one.
    let gone = Monitor::controlled((30_000, 30_000)).unwrap();
    let primary = Monitor::controlled((0, 0)).unwrap();
    assert_eq!(gone.device, primary.device);
}
#[test]
fn layout_is_compact_at_every_scale_and_never_overlaps_the_button() {
    for dpi in [96, 120, 144, 192, 288] {
        let limit = |value: i32| (value * dpi as i32 + 48) / 96;
        for collapsed in [false, true] {
            let plan = layout(dpi, collapsed);
            let all = rect(0, 0, plan.width, plan.height);
            assert!(plan.width <= limit(320) && plan.height <= limit(56));
            assert!(plan.width >= limit(120) && plan.height >= limit(32));
            assert!(inside(all, plan.stop) && inside(all, plan.toggle));
            assert!(plan.stop.right <= plan.toggle.left);
            assert!(plan.name.right <= plan.stop.left && plan.line.right <= plan.stop.left);
        }
    }
}
/// Uses the real pointer, so it runs only on request: the release build runner
/// sets PALISADE_UI_INPUT_FIXTURE, and nothing else touches the mouse.
#[test]
fn an_injected_press_does_nothing() {
    if std::env::var_os("PALISADE_UI_INPUT_FIXTURE").is_none() {
        return;
    }
    let mouse = |flags| unsafe {
        let mut input: INPUT = zeroed();
        input.r#type = INPUT_MOUSE;
        input.Anonymous.mi.dwFlags = flags;
        assert_eq!(SendInput(1, &input, size_of::<INPUT>() as i32), 1);
        thread::sleep(Duration::from_millis(80));
    };
    let _dpi = crate::windows::input::DpiScope::enter().unwrap();
    let shown = Shown::new(true);
    let before = rect_of(shown.bar());
    let source = Source {
        x: before.left,
        y: before.top,
        width: 320,
        height: 56,
        generation: 1,
    };
    let button = |down| Action::Button {
        button: "left".into(),
        down,
        source_gen: 1,
    };
    let centre = |window| {
        let at = rect_of(window);
        ((at.left + at.right) / 2, (at.top + at.bottom) / 2)
    };
    for point in [
        centre(shown.button(STOP)),
        centre(shown.button(TOGGLE)),
        (before.left + 20, before.top + 20),
    ] {
        unsafe { SetCursorPos(point.0, point.1) };
        assert!(under_pointer());
        // The helper's own path drops the press without ending its input.
        for shared in [false, true] {
            let mut backend = if shared {
                WindowsBackend::shared(7)
            } else {
                WindowsBackend::new(7)
            };
            let wheel = Action::Wheel {
                dx: 0,
                dy: 1,
                source_gen: 1,
            };
            for action in [button(true), wheel] {
                assert_eq!(
                    backend.host_priority(&source, &action, &Ledger::default()),
                    Err(crate::shared_control::HOST_PRIORITY)
                );
            }
            backend
                .host_priority(&source, &button(false), &Ledger::default())
                .unwrap();
        }
        // And the bar ignores one that arrives anyway, including a drag.
        mouse(MOUSEEVENTF_LEFTDOWN);
        unsafe { SetCursorPos(point.0 + 40, point.1 + 60) };
        mouse(0);
        unsafe { SetCursorPos(point.0, point.1) };
        mouse(MOUSEEVENTF_LEFTUP);
    }
    let after = rect_of(shown.bar());
    assert_eq!((after.left, after.top), (before.left, before.top));
    assert_eq!(after.right, before.right);
    assert!(!shown.stopped() && !shown.launch.load(Ordering::SeqCst));
    unsafe { SetCursorPos(before.left + 20, before.bottom + 40) };
    assert!(!under_pointer());
}
