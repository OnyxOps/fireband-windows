//! The visible "a helper controls this PC" bar with its Stop button.
//!
//! It lives in the monitor process, on the same thread as the hidden Stop
//! listener, so a frozen or crashed page cannot hide it. The monitor shows it
//! before it arms an input executor and refuses to arm when it cannot be seen.
//! It goes away on the kernel objects that end that executor, not on a message.
use super::process_tree::StopEvent;
use std::{
    cell::{Cell, RefCell},
    collections::BTreeMap,
    mem::{offset_of, size_of, zeroed},
    os::windows::io::{AsRawHandle, OwnedHandle},
    ptr,
    rc::Rc,
    sync::Arc,
};
use windows_sys::{
    Win32::{
        Foundation::*,
        Graphics::Gdi::*,
        System::{LibraryLoader::GetModuleHandleW, Threading::*},
        UI::{
            Accessibility::{HCF_HIGHCONTRASTON, HIGHCONTRASTW, NotifyWinEvent},
            Controls::*,
            HiDpi::GetDpiForWindow,
            Input::{KeyboardAndMouse::*, *},
            Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass},
            WindowsAndMessaging::*,
        },
    },
    core::w,
};

pub(crate) const HOTKEY_TEXT: &str = "Ctrl+Alt+Shift+F10";
const CLASS: windows_sys::core::PCWSTR = w!("FirebandAssistStop");
const CLASS_NAME: &str = "FirebandAssistStop";
const STOP: usize = 1;
const TOGGLE: usize = 2;

/// One armed input generation, as the monitor knows it.
pub(crate) struct Control {
    pub helper: String,
    pub shared: bool,
    /// Top left corner of the controlled monitor, in physical pixels.
    pub origin: (i32, i32),
    /// Signalled directly by the button, before anything else is told.
    pub stop: Arc<StopEvent>,
    /// Any one of these signalled means input has ended.
    pub ends: Vec<OwnedHandle>,
}
impl Control {
    fn ended(&self) -> bool {
        self.ends
            .iter()
            .any(|end| unsafe { WaitForSingleObject(end.as_raw_handle(), 0) } != WAIT_TIMEOUT)
    }
}
fn control_line(shared: bool) -> &'static str {
    if shared {
        "is controlling this PC with you."
    } else {
        "is controlling this PC."
    }
}
fn wide(text: &str) -> Vec<u16> {
    text.encode_utf16().chain(Some(0)).collect()
}

const fn rect(left: i32, top: i32, right: i32, bottom: i32) -> RECT {
    RECT {
        left,
        top,
        right,
        bottom,
    }
}
struct Layout {
    width: i32,
    height: i32,
    stop: RECT,
    toggle: RECT,
    name: RECT,
    line: RECT,
}
/// Fixed positions: a long name is shortened, the button never moves.
fn layout(dpi: u32, collapsed: bool) -> Layout {
    let px = |value: i32| (value * dpi as i32 + 48) / 96;
    let scale = |r: RECT| rect(px(r.left), px(r.top), px(r.right), px(r.bottom));
    if collapsed {
        Layout {
            width: px(120),
            height: px(32),
            stop: scale(rect(4, 4, 88, 28)),
            toggle: scale(rect(92, 4, 116, 28)),
            name: rect(0, 0, 0, 0),
            line: rect(0, 0, 0, 0),
        }
    } else {
        Layout {
            width: px(320),
            height: px(56),
            stop: scale(rect(192, 12, 284, 44)),
            toggle: scale(rect(290, 16, 314, 40)),
            name: scale(rect(12, 9, 186, 28)),
            line: scale(rect(12, 28, 186, 46)),
        }
    }
}
/// Top centre, or where the host last put it on this monitor, always fully inside.
fn place(area: RECT, (width, height): (i32, i32), saved: Option<(i32, i32)>) -> (i32, i32) {
    let (dx, dy) = saved.unwrap_or(((area.right - area.left - width) / 2, 0));
    (
        (area.left + dx).min(area.right - width).max(area.left),
        (area.top + dy).min(area.bottom - height).max(area.top),
    )
}
fn inside(area: RECT, window: RECT) -> bool {
    window.left >= area.left
        && window.top >= area.top
        && window.right <= area.right
        && window.bottom <= area.bottom
}
struct Monitor {
    device: [u16; 32],
    area: RECT,
}
impl Monitor {
    fn read(handle: HMONITOR) -> Option<Self> {
        let mut info: MONITORINFOEXW = unsafe { zeroed() };
        info.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
        (!handle.is_null()
            && unsafe { GetMonitorInfoW(handle, (&mut info as *mut MONITORINFOEXW).cast()) } != 0)
            .then_some(Self {
                device: info.szDevice,
                area: info.monitorInfo.rcWork,
            })
    }
    /// The controlled monitor, or the primary one when that is gone.
    fn controlled((x, y): (i32, i32)) -> Option<Self> {
        let at = |point, flags| unsafe { MonitorFromPoint(point, flags) };
        Self::read(at(POINT { x, y }, MONITOR_DEFAULTTONULL))
            .or_else(|| Self::read(at(POINT { x: 0, y: 0 }, MONITOR_DEFAULTTOPRIMARY)))
    }
    fn of(window: HWND) -> Option<Self> {
        Self::read(unsafe { MonitorFromWindow(window, MONITOR_DEFAULTTONULL) })
    }
}

/// The helper's input is always `SendInput`, which Windows marks as injected.
fn origin() -> Option<INPUT_MESSAGE_ORIGIN_ID> {
    let mut source: INPUT_MESSAGE_SOURCE = unsafe { zeroed() };
    (unsafe { GetCurrentInputMessageSource(&mut source) } != 0).then_some(source.originId)
}
/// Moving or collapsing needs proof that the host did it.
fn from_host() -> bool {
    origin() == Some(IMO_HARDWARE)
}
/// Stopping needs only the absence of proof that the helper did it: a touch or
/// an unknown device must still be able to stop.
fn may_stop() -> bool {
    origin() != Some(IMO_INJECTED)
}

struct Colors {
    back: COLORREF,
    text: COLORREF,
    border: COLORREF,
    stop: COLORREF,
    stop_text: COLORREF,
}
fn colors() -> Colors {
    let mut contrast: HIGHCONTRASTW = unsafe { zeroed() };
    contrast.cbSize = size_of::<HIGHCONTRASTW>() as u32;
    let high = unsafe {
        SystemParametersInfoW(
            SPI_GETHIGHCONTRAST,
            contrast.cbSize,
            (&mut contrast as *mut HIGHCONTRASTW).cast(),
            0,
        )
    } != 0
        && contrast.dwFlags & HCF_HIGHCONTRASTON != 0;
    if high {
        let system = |index| unsafe { GetSysColor(index) };
        Colors {
            back: system(COLOR_WINDOW),
            text: system(COLOR_WINDOWTEXT),
            border: system(COLOR_WINDOWTEXT),
            stop: system(COLOR_HIGHLIGHT),
            stop_text: system(COLOR_HIGHLIGHTTEXT),
        }
    } else {
        // Fireband #14110f, #f6efe6 and #ff8a54, as 0x00BBGGRR.
        Colors {
            back: 0x000f_1114,
            text: 0x00e6_eff6,
            border: 0x0054_8aff,
            stop: 0x0054_8aff,
            stop_text: 0x000f_1114,
        }
    }
}

struct Bar {
    control: Control,
    window: HWND,
    stop: HWND,
    toggle: HWND,
    collapsed: Cell<bool>,
    /// The button a trusted press started on.
    pressed: Cell<HWND>,
    /// Pointer offset inside the bar while the host drags it.
    drag: Cell<Option<(i32, i32)>>,
    fonts: Cell<[HFONT; 2]>,
}
impl Drop for Bar {
    fn drop(&mut self) {
        for font in self.fonts.get() {
            if !font.is_null() {
                unsafe { DeleteObject(font) };
            }
        }
    }
}
/// Owned by the Stop thread. Window procedures borrow it only to clone the bar,
/// because every positioning call can re-enter them.
pub(super) struct Host {
    revoke: Box<dyn Fn()>,
    bar: RefCell<Option<Rc<Bar>>>,
    saved: RefCell<BTreeMap<[u16; 32], (i32, i32)>>,
}
impl Host {
    pub(super) fn new(revoke: Box<dyn Fn()>) -> Self {
        Self {
            revoke,
            bar: RefCell::new(None),
            saved: RefCell::default(),
        }
    }
    fn bar(&self) -> Option<Rc<Bar>> {
        self.bar.borrow().clone()
    }
    #[cfg(test)]
    pub(super) fn window(&self) -> HWND {
        self.bar().map_or(ptr::null_mut(), |bar| bar.window)
    }
    /// Ends the controlled input itself, without waiting for any other process.
    pub(super) fn end_control(&self) {
        if let Some(bar) = self.bar() {
            let _ = bar.control.stop.revoke();
        }
    }
    fn press_stop(&self) {
        self.end_control();
        (self.revoke)();
    }
    pub(super) fn close(&self) {
        let bar = self.bar.borrow_mut().take();
        if let Some(bar) = bar {
            unsafe { DestroyWindow(bar.window) };
        }
    }
    /// True only when the bar is on screen with a usable Stop button.
    pub(super) fn open(&self, control: Control) -> bool {
        self.close();
        if control.ended() {
            return false;
        }
        unsafe {
            let Some(bar) = self.create(control) else {
                return false;
            };
            let bar = Rc::new(bar);
            *self.bar.borrow_mut() = Some(bar.clone());
            let Some(monitor) = Monitor::controlled(bar.control.origin) else {
                self.close();
                return false;
            };
            self.arrange(&bar, Some(&monitor));
            // The helper must not see the bar in the shared picture. Older
            // Windows 10 cannot do this; the bar is then visible to both.
            SetWindowDisplayAffinity(bar.window, WDA_EXCLUDEFROMCAPTURE);
            if !super::lifecycle::show_required_window(bar.window, false) || !self.visible(&bar) {
                self.close();
                return false;
            }
            UpdateWindow(bar.window);
            NotifyWinEvent(EVENT_SYSTEM_ALERT, bar.window, OBJID_WINDOW, 0);
        }
        true
    }
    unsafe fn create(&self, control: Control) -> Option<Bar> {
        unsafe {
            let module = GetModuleHandleW(ptr::null());
            let class = WNDCLASSW {
                lpfnWndProc: Some(bar_proc),
                hInstance: module,
                lpszClassName: CLASS,
                hCursor: LoadCursorW(ptr::null_mut(), IDC_ARROW),
                ..zeroed()
            };
            RegisterClassW(&class);
            let sentence = format!("{} {}", control.helper, control_line(control.shared));
            let data = self as *const Self;
            let window = CreateWindowExW(
                WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE,
                CLASS,
                wide(&sentence).as_ptr(),
                WS_POPUP | WS_CLIPCHILDREN,
                control.origin.0,
                control.origin.1,
                1,
                1,
                ptr::null_mut(),
                ptr::null_mut(),
                module,
                data.cast(),
            );
            if window.is_null() {
                return None;
            }
            // The button says in full what it does to a screen reader and draws
            // only the short label.
            let button = |id: usize, name: &str| {
                let hwnd = CreateWindowExW(
                    0,
                    w!("BUTTON"),
                    wide(name).as_ptr(),
                    WS_CHILD | WS_VISIBLE | WS_TABSTOP | BS_OWNERDRAW as u32,
                    0,
                    0,
                    1,
                    1,
                    window,
                    id as HMENU,
                    module,
                    ptr::null(),
                );
                if !hwnd.is_null()
                    && SetWindowSubclass(hwnd, Some(button_proc), id, data as usize) == 0
                {
                    DestroyWindow(hwnd);
                    return ptr::null_mut();
                }
                hwnd
            };
            let stop = button(STOP, &format!("Stop Assist, {sentence} {HOTKEY_TEXT}"));
            let toggle = button(TOGGLE, "Make this bar smaller");
            if stop.is_null() || toggle.is_null() {
                DestroyWindow(window);
                return None;
            }
            tooltip(window, stop, &format!("Stop Assist ({HOTKEY_TEXT})"));
            Some(Bar {
                control,
                window,
                stop,
                toggle,
                collapsed: Cell::new(false),
                pressed: Cell::new(ptr::null_mut()),
                drag: Cell::new(None),
                fonts: Cell::new([ptr::null_mut(); 2]),
            })
        }
    }
    /// Sizes the bar for its monitor. With `monitor` it also moves there.
    unsafe fn arrange(&self, bar: &Bar, monitor: Option<&Monitor>) {
        unsafe {
            if let Some(monitor) = monitor {
                // Enter the monitor first, so that the window reports its scale.
                SetWindowPos(
                    bar.window,
                    ptr::null_mut(),
                    monitor.area.left,
                    monitor.area.top,
                    0,
                    0,
                    SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                );
            }
            let dpi = GetDpiForWindow(bar.window).max(96);
            let plan = layout(dpi, bar.collapsed.get());
            let font = |size: i32, weight: u32| {
                CreateFontW(
                    -(size * dpi as i32 + 48) / 96,
                    0,
                    0,
                    0,
                    weight as i32,
                    0,
                    0,
                    0,
                    DEFAULT_CHARSET as _,
                    OUT_DEFAULT_PRECIS as _,
                    CLIP_DEFAULT_PRECIS as _,
                    CLEARTYPE_QUALITY as _,
                    0,
                    w!("Segoe UI"),
                )
            };
            for old in bar
                .fonts
                .replace([font(13, FW_SEMIBOLD), font(12, FW_NORMAL)])
            {
                if !old.is_null() {
                    DeleteObject(old);
                }
            }
            let mut current = zeroed();
            GetWindowRect(bar.window, &mut current);
            let (x, y) = match monitor {
                Some(monitor) => place(
                    monitor.area,
                    (plan.width, plan.height),
                    self.saved.borrow().get(&monitor.device).copied(),
                ),
                None => (current.left, current.top),
            };
            for (child, at) in [(bar.stop, plan.stop), (bar.toggle, plan.toggle)] {
                SetWindowPos(
                    child,
                    ptr::null_mut(),
                    at.left,
                    at.top,
                    at.right - at.left,
                    at.bottom - at.top,
                    SWP_NOZORDER | SWP_NOACTIVATE,
                );
            }
            SetWindowPos(
                bar.window,
                ptr::null_mut(),
                x,
                y,
                plan.width,
                plan.height,
                SWP_NOZORDER | SWP_NOACTIVATE,
            );
            RedrawWindow(
                bar.window,
                ptr::null(),
                ptr::null_mut(),
                RDW_INVALIDATE | RDW_ERASE | RDW_ALLCHILDREN,
            );
        }
    }
    fn visible(&self, bar: &Bar) -> bool {
        unsafe {
            let mut at = zeroed();
            IsWindowVisible(bar.window) != 0
                && IsIconic(bar.window) == 0
                && IsWindowVisible(bar.stop) != 0
                && GetWindowRect(bar.window, &mut at) != 0
                && Monitor::of(bar.window).is_some_and(|monitor| inside(monitor.area, at))
        }
    }
    fn toggle(&self, bar: &Bar) {
        let collapsed = !bar.collapsed.get();
        bar.collapsed.set(collapsed);
        unsafe {
            SetWindowTextW(
                bar.toggle,
                if collapsed {
                    w!("Show who is controlling this PC")
                } else {
                    w!("Make this bar smaller")
                },
            );
            self.arrange(bar, None);
        }
        self.settle(bar);
    }
    /// Brings the bar fully onto a connected monitor and remembers where.
    fn settle(&self, bar: &Bar) {
        unsafe {
            let mut at: RECT = zeroed();
            GetWindowRect(bar.window, &mut at);
            let Some(monitor) = Monitor::of(bar.window) else {
                if let Some(monitor) = Monitor::controlled(bar.control.origin) {
                    self.arrange(bar, Some(&monitor));
                }
                return;
            };
            let offset = (at.left - monitor.area.left, at.top - monitor.area.top);
            let (x, y) = place(
                monitor.area,
                (at.right - at.left, at.bottom - at.top),
                Some(offset),
            );
            self.saved.borrow_mut().insert(
                monitor.device,
                (x - monitor.area.left, y - monitor.area.top),
            );
            if (x, y) != (at.left, at.top) {
                SetWindowPos(
                    bar.window,
                    ptr::null_mut(),
                    x,
                    y,
                    0,
                    0,
                    SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                );
            }
        }
    }
    /// Runs on the listener's timer. Control never continues behind a hidden,
    /// covered or lost bar: it is restored, or control ends.
    pub(super) fn tick(&self) {
        let Some(bar) = self.bar() else { return };
        if bar.control.ended() {
            self.close();
            return;
        }
        if bar.drag.get().is_some() {
            // A lost release must not leave the bar unattended.
            if [VK_LBUTTON, VK_RBUTTON]
                .iter()
                .all(|key| unsafe { GetAsyncKeyState(i32::from(*key)) } >= 0)
            {
                unsafe { ReleaseCapture() };
            }
            return;
        }
        if !self.visible(&bar) {
            let shown = unsafe {
                IsWindow(bar.window) != 0 && {
                    if let Some(monitor) =
                        Monitor::of(bar.window).or_else(|| Monitor::controlled(bar.control.origin))
                    {
                        ShowWindow(bar.window, SW_SHOWNOACTIVATE);
                        self.arrange(&bar, Some(&monitor));
                    }
                    super::lifecycle::show_required_window(bar.window, false)
                }
            };
            if !shown || !self.visible(&bar) {
                self.press_stop();
                return;
            }
        }
        if covered(bar.window) {
            unsafe { super::lifecycle::show_required_window(bar.window, false) };
        }
    }
    fn paint(&self, bar: &Bar) {
        unsafe {
            let mut paint = zeroed();
            let dc = BeginPaint(bar.window, &mut paint);
            let colors = colors();
            let mut area = zeroed();
            GetClientRect(bar.window, &mut area);
            fill(dc, &area, colors.back, Some(colors.border));
            if !bar.collapsed.get() {
                let plan = layout(GetDpiForWindow(bar.window).max(96), false);
                SetTextColor(dc, colors.text);
                let [name, line] = bar.fonts.get();
                text(dc, name, &bar.control.helper, plan.name, DT_LEFT);
                text(
                    dc,
                    line,
                    control_line(bar.control.shared),
                    plan.line,
                    DT_LEFT,
                );
            }
            EndPaint(bar.window, &paint);
        }
    }
    fn draw_button(&self, bar: &Bar, item: &DRAWITEMSTRUCT) {
        unsafe {
            let colors = colors();
            let stop = item.hwndItem == bar.stop;
            let (back, front) = if stop {
                (colors.stop, colors.stop_text)
            } else {
                (colors.back, colors.text)
            };
            let down = item.itemState & ODS_SELECTED != 0;
            // A pressed button swaps its colours, which also works in high contrast.
            let (back, front) = if down { (front, back) } else { (back, front) };
            fill(
                item.hDC,
                &item.rcItem,
                back,
                (!stop || down).then_some(colors.border),
            );
            SetTextColor(item.hDC, front);
            let label = match (stop, bar.collapsed.get()) {
                (true, false) => "Stop Assist",
                (true, true) => "Stop",
                (false, false) => "\u{2013}",
                (false, true) => "+",
            };
            text(item.hDC, bar.fonts.get()[0], label, item.rcItem, DT_CENTER);
            if item.itemState & ODS_FOCUS != 0 {
                DrawFocusRect(item.hDC, &item.rcItem);
            }
        }
    }
}
unsafe fn fill(dc: HDC, area: &RECT, color: COLORREF, border: Option<COLORREF>) {
    unsafe {
        let brush = CreateSolidBrush(color);
        FillRect(dc, area, brush);
        DeleteObject(brush);
        if let Some(border) = border {
            let brush = CreateSolidBrush(border);
            FrameRect(dc, area, brush);
            DeleteObject(brush);
        }
    }
}
unsafe fn text(dc: HDC, font: HFONT, value: &str, mut at: RECT, align: DRAW_TEXT_FORMAT) {
    unsafe {
        let old = SelectObject(dc, font);
        SetBkMode(dc, TRANSPARENT as _);
        let value = wide(value);
        DrawTextW(
            dc,
            value.as_ptr(),
            -1,
            &mut at,
            align | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS | DT_NOPREFIX,
        );
        SelectObject(dc, old);
    }
}
/// Cosmetic: the bar works without it.
unsafe fn tooltip(window: HWND, button: HWND, value: &str) {
    unsafe {
        InitCommonControlsEx(&INITCOMMONCONTROLSEX {
            dwSize: size_of::<INITCOMMONCONTROLSEX>() as u32,
            dwICC: ICC_BAR_CLASSES,
        });
        let tip = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_NOACTIVATE,
            TOOLTIPS_CLASSW,
            ptr::null(),
            WS_POPUP | TTS_ALWAYSTIP | TTS_NOPREFIX,
            0,
            0,
            0,
            0,
            window,
            ptr::null_mut(),
            GetModuleHandleW(ptr::null()),
            ptr::null(),
        );
        if tip.is_null() {
            return;
        }
        SetWindowDisplayAffinity(tip, WDA_EXCLUDEFROMCAPTURE);
        let mut value = wide(value);
        let info = TTTOOLINFOW {
            // Common controls 5, loaded without a manifest, reject the longer
            // structure that ends in lpReserved.
            cbSize: offset_of!(TTTOOLINFOW, lpReserved) as u32,
            uFlags: TTF_IDISHWND | TTF_SUBCLASS,
            hwnd: window,
            uId: button as usize,
            lpszText: value.as_mut_ptr(),
            ..zeroed()
        };
        SendMessageW(tip, TTM_ADDTOOLW, 0, &info as *const TTTOOLINFOW as LPARAM);
    }
}
/// Another program's visible window lies above the bar and overlaps it.
fn covered(window: HWND) -> bool {
    unsafe {
        let mut own: RECT = zeroed();
        GetWindowRect(window, &mut own);
        let mut above = GetWindow(window, GW_HWNDPREV);
        for _ in 0..256 {
            if above.is_null() {
                return false;
            }
            let mut pid = 0;
            GetWindowThreadProcessId(above, &mut pid);
            let mut at: RECT = zeroed();
            let mut overlap: RECT = zeroed();
            if pid != GetCurrentProcessId()
                && IsWindowVisible(above) != 0
                && GetWindowRect(above, &mut at) != 0
                && IntersectRect(&mut overlap, &own, &at) != 0
            {
                return true;
            }
            above = GetWindow(above, GW_HWNDPREV);
        }
        true
    }
}
/// The pointer is over a Stop bar of this same program (in any of its processes).
/// Used to drop the helper's presses there; see `WindowsBackend`.
pub(crate) fn under_pointer() -> bool {
    let Ok(_dpi) = super::input::DpiScope::enter() else {
        return false;
    };
    unsafe {
        let mut point: POINT = zeroed();
        if GetPhysicalCursorPos(&mut point) == 0 {
            return false;
        }
        let window = GetAncestor(WindowFromPoint(point), GA_ROOT);
        let mut name = [0u16; 32];
        let length = GetClassNameW(window, name.as_mut_ptr(), name.len() as i32);
        if window.is_null() || String::from_utf16_lossy(&name[..length as usize]) != CLASS_NAME {
            return false;
        }
        let mut pid = 0;
        GetWindowThreadProcessId(window, &mut pid);
        image(pid).is_some_and(|image| Some(image) == self::image(GetCurrentProcessId()))
    }
}
fn image(pid: u32) -> Option<String> {
    unsafe {
        let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if process.is_null() {
            return None;
        }
        let mut path = vec![0u16; 32768];
        let mut length = path.len() as u32;
        let ok = QueryFullProcessImageNameW(process, 0, path.as_mut_ptr(), &mut length) != 0;
        CloseHandle(process);
        ok.then(|| String::from_utf16_lossy(&path[..length as usize]).to_ascii_lowercase())
    }
}
fn point(lparam: LPARAM) -> POINT {
    POINT {
        x: i32::from(lparam as i16),
        y: i32::from((lparam >> 16) as i16),
    }
}
unsafe extern "system" fn bar_proc(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
) -> LRESULT {
    unsafe {
        if message == WM_NCCREATE {
            let create = &*(lparam as *const CREATESTRUCTW);
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, create.lpCreateParams as isize);
        }
        let host = GetWindowLongPtrW(hwnd, GWLP_USERDATA) as *const Host;
        if host.is_null() {
            return DefWindowProcW(hwnd, message, wparam, lparam);
        }
        let host = &*host;
        let Some(bar) = host.bar().filter(|bar| bar.window == hwnd) else {
            return DefWindowProcW(hwnd, message, wparam, lparam);
        };
        match message {
            WM_CLOSE => host.press_stop(),
            WM_MOUSEACTIVATE => return MA_NOACTIVATE as LRESULT,
            WM_ERASEBKGND => return 1,
            WM_PAINT => host.paint(&bar),
            WM_DRAWITEM => {
                host.draw_button(&bar, &*(lparam as *const DRAWITEMSTRUCT));
                return 1;
            }
            WM_SYSCOLORCHANGE | WM_SETTINGCHANGE | WM_DPICHANGED => host.arrange(&bar, None),
            WM_LBUTTONDOWN if from_host() => {
                let at = point(lparam);
                bar.drag.set(Some((at.x, at.y)));
                SetCapture(hwnd);
            }
            WM_MOUSEMOVE if from_host() => {
                if let Some((x, y)) = bar.drag.get() {
                    let mut at = point(lparam);
                    ClientToScreen(hwnd, &mut at);
                    SetWindowPos(
                        hwnd,
                        ptr::null_mut(),
                        at.x - x,
                        at.y - y,
                        0,
                        0,
                        SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                    );
                }
            }
            WM_LBUTTONUP if from_host() && bar.drag.get().is_some() => {
                ReleaseCapture();
            }
            WM_CAPTURECHANGED | WM_CANCELMODE if bar.drag.take().is_some() => host.settle(&bar),
            WM_LBUTTONDOWN | WM_LBUTTONUP | WM_MOUSEMOVE | WM_COMMAND => (),
            _ => return DefWindowProcW(hwnd, message, wparam, lparam),
        }
        0
    }
}
unsafe extern "system" fn button_proc(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    id: usize,
    data: usize,
) -> LRESULT {
    unsafe {
        if message == WM_NCDESTROY {
            RemoveWindowSubclass(hwnd, Some(button_proc), id);
            return DefSubclassProc(hwnd, message, wparam, lparam);
        }
        let host = &*(data as *const Host);
        let Some(bar) = host.bar() else {
            return DefSubclassProc(hwnd, message, wparam, lparam);
        };
        let act = || {
            if id == STOP {
                host.press_stop();
            } else {
                host.toggle(&bar);
            }
        };
        let allowed = || if id == STOP { may_stop() } else { from_host() };
        let key = matches!(wparam as u16, VK_RETURN | VK_SPACE);
        match message {
            // Assistive technology invokes a button this way. Injected input
            // cannot: its presses arrive as the mouse and key messages below.
            BM_CLICK => act(),
            WM_GETDLGCODE if key => return DLGC_WANTMESSAGE as LRESULT,
            // The default handler would take the focus from the host's program.
            WM_LBUTTONDOWN | WM_LBUTTONDBLCLK => {
                if allowed() {
                    SetCapture(hwnd);
                    bar.pressed.set(hwnd);
                    SendMessageW(hwnd, BM_SETSTATE, 1, 0);
                }
            }
            WM_KEYDOWN if key => {
                if allowed() && lparam & (1 << 30) == 0 {
                    bar.pressed.set(hwnd);
                    SendMessageW(hwnd, BM_SETSTATE, 1, 0);
                }
            }
            WM_LBUTTONUP | WM_KEYUP if message == WM_LBUTTONUP || key => {
                if allowed() && bar.pressed.replace(ptr::null_mut()) == hwnd {
                    let mut area = zeroed();
                    GetClientRect(hwnd, &mut area);
                    let hit = message == WM_KEYUP || PtInRect(&area, point(lparam)) != 0;
                    SendMessageW(hwnd, BM_SETSTATE, 0, 0);
                    if message == WM_LBUTTONUP {
                        ReleaseCapture();
                    }
                    if hit {
                        act();
                    }
                }
            }
            WM_CAPTURECHANGED | WM_CANCELMODE | WM_KILLFOCUS => {
                bar.pressed.set(ptr::null_mut());
                SendMessageW(hwnd, BM_SETSTATE, 0, 0);
                return DefSubclassProc(hwnd, message, wparam, lparam);
            }
            _ => return DefSubclassProc(hwnd, message, wparam, lparam),
        }
        0
    }
}

#[cfg(test)]
mod tests;
