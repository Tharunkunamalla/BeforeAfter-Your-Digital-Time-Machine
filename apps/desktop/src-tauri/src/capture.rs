use crate::storage::Result;
use serde_json::{json, Value};
use std::{os::windows::process::CommandExt, path::Path, process::Command};
use windows::{
    core::PWSTR,
    Win32::{
        Foundation::*,
        Graphics::Gdi::*,
        System::Threading::*,
        UI::{HiDpi::GetDpiForWindow, WindowsAndMessaging::*},
    },
};

unsafe fn monitor(h: HWND) -> MONITORINFOEXW {
    let mut m = MONITORINFOEXW::default();
    m.monitorInfo.cbSize = std::mem::size_of_val(&m) as _;
    let _ = GetMonitorInfoW(
        MonitorFromWindow(h, MONITOR_DEFAULTTONEAREST),
        &mut m.monitorInfo,
    );
    m
}
fn wide(buf: &[u16]) -> String {
    String::from_utf16_lossy(buf.split(|x| *x == 0).next().unwrap())
}
unsafe extern "system" fn visit(h: HWND, arg: LPARAM) -> BOOL {
    let out = &mut *(arg.0 as *mut Vec<Value>);
    let mut pid = 0;
    GetWindowThreadProcessId(h, Some(&mut pid));
    if pid == std::process::id()
        || !IsWindowVisible(h).as_bool()
        || GetWindowLongW(h, GWL_EXSTYLE) & WS_EX_TOOLWINDOW.0 as i32 != 0
    {
        return TRUE;
    }
    let mut buf = [0; 2048];
    if GetWindowTextW(h, &mut buf) == 0 {
        return TRUE;
    }
    let title = wide(&buf);
    let n = GetClassNameW(h, &mut buf);
    let class = String::from_utf16_lossy(&buf[..n as usize]);
    if matches!(
        class.as_str(),
        "Progman" | "WorkerW" | "Shell_TrayWnd" | "#32770" | "Windows.UI.Core.CoreWindow"
    ) {
        return TRUE;
    }
    let mut path = String::new();
    if let Ok(p) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) {
        let mut size = buf.len() as u32;
        if QueryFullProcessImageNameW(p, PROCESS_NAME_WIN32, PWSTR(buf.as_mut_ptr()), &mut size)
            .is_ok()
        {
            path = String::from_utf16_lossy(&buf[..size as usize])
        }
        let _ = CloseHandle(p);
    }
    let name = Path::new(&path)
        .file_stem()
        .unwrap_or_default()
        .to_string_lossy()
        .to_string();
    let lower = name.to_lowercase();
    if matches!(
        lower.as_str(),
        "searchhost"
            | "startmenuexperiencehost"
            | "shellexperiencehost"
            | "textinputhost"
            | "lockapp"
    ) || lower == "explorer" && class != "CabinetWClass"
    {
        return TRUE;
    }
    let mut rect = RECT::default();
    if GetWindowRect(h, &mut rect).is_err() {
        return TRUE;
    }
    let state = if IsIconic(h).as_bool() {
        "min"
    } else if IsZoomed(h).as_bool() {
        "max"
    } else {
        "normal"
    };
    let m = monitor(h);
    let r = m.monitorInfo.rcWork;
    if state != "normal" {
        let mut p = WINDOWPLACEMENT::default();
        p.length = std::mem::size_of_val(&p) as _;
        if GetWindowPlacement(h, &mut p).is_ok() {
            rect = p.rcNormalPosition;
            rect.left += r.left - m.monitorInfo.rcMonitor.left;
            rect.right += r.left - m.monitorInfo.rcMonitor.left;
            rect.top += r.top - m.monitorInfo.rcMonitor.top;
            rect.bottom += r.top - m.monitorInfo.rcMonitor.top;
        }
    }
    let w = (r.right - r.left).max(1) as f64;
    let height = (r.bottom - r.top).max(1) as f64;
    let kind = if path.is_empty() || lower == "applicationframehost" {
        "Unavailable"
    } else if matches!(
        lower.as_str(),
        "cmd" | "powershell" | "pwsh" | "windowsterminal" | "wsl"
    ) {
        "Terminal"
    } else {
        "App"
    };
    out.push(json!({"hwnd":h.0 as usize,"pid":pid,"name":if name.is_empty(){&class}else{&name},"title":title,"class":class,"kind":kind,"path":path,"layout":{"monitor":wide(&m.szDevice),"dpi":GetDpiForWindow(h),"state":state,"x":(rect.left-r.left) as f64/w,"y":(rect.top-r.top) as f64/height,"w":(rect.right-rect.left) as f64/w,"h":(rect.bottom-rect.top) as f64/height}}));
    TRUE
}
pub fn scan(folders: bool) -> Result<Vec<Value>> {
    let mut rows: Vec<Value> = vec![];
    unsafe {
        EnumWindows(Some(visit), LPARAM(&mut rows as *mut _ as isize)).map_err(|e| e.to_string())?
    }
    if folders && rows.iter().any(|v| v["class"] == "CabinetWClass") {
        let script = r#"[Console]::OutputEncoding=[Text.Encoding]::UTF8; (New-Object -ComObject Shell.Application).Windows() | ForEach-Object {if($_.Document.Folder.Self.IsFileSystem){[pscustomobject]@{id=$_.HWND;path=$_.Document.Folder.Self.Path}|ConvertTo-Json -Compress}}"#;
        if let Ok(output) = Command::new(system("WindowsPowerShell\\v1.0\\powershell.exe"))
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .creation_flags(0x08000000)
            .output()
        {
            for line in String::from_utf8_lossy(&output.stdout).lines() {
                if let Ok(f) = serde_json::from_str::<Value>(line) {
                    if let Some(row) = rows
                        .iter_mut()
                        .find(|r| r["hwnd"] == f["id"] && r["kind"] == "App")
                    {
                        row["kind"] = "Folder".into();
                        row["path"] = f["path"].clone();
                        row["name"] = f["path"].clone();
                    }
                }
            }
        }
    }
    Ok(rows)
}
pub fn system(file: &str) -> std::path::PathBuf {
    Path::new(&std::env::var_os("SystemRoot").unwrap())
        .join("System32")
        .join(file)
}
pub fn handle(v: &Value) -> HWND {
    HWND(v["hwnd"].as_u64().unwrap_or_default() as usize as _)
}
unsafe extern "system" fn find_monitor(m: HMONITOR, _: HDC, _: *mut RECT, arg: LPARAM) -> BOOL {
    let pair = &mut *(arg.0 as *mut (String, RECT));
    let mut info = MONITORINFOEXW::default();
    info.monitorInfo.cbSize = std::mem::size_of_val(&info) as _;
    if GetMonitorInfoW(m, &mut info.monitorInfo).as_bool()
        && (info.monitorInfo.dwFlags == 1 || wide(&info.szDevice) == pair.0)
    {
        pair.1 = info.monitorInfo.rcWork;
        if wide(&info.szDevice) == pair.0 {
            return FALSE;
        }
    }
    TRUE
}
fn axis(start: i32, end: i32, x: f64, w: f64) -> (i32, i32) {
    let span = (end - start).max(1);
    let size = ((span as f64 * w) as i32).clamp(100.min(span), span);
    (
        start + ((span as f64 * x) as i32).clamp(0, span - size),
        size,
    )
}
pub fn position(row: &Value, l: &Value) -> Result<()> {
    if l.is_null() {
        return Ok(());
    }
    unsafe {
        let mut pair = (
            l["monitor"].as_str().unwrap_or("").to_owned(),
            RECT::default(),
        );
        let _ = EnumDisplayMonitors(
            None,
            None,
            Some(find_monitor),
            LPARAM(&mut pair as *mut _ as isize),
        );
        let r = pair.1;
        if r.right <= r.left {
            return Err("No usable monitor".into());
        }
        let f = |k: &str| l[k].as_f64().unwrap_or_default();
        let (x, w) = axis(r.left, r.right, f("x"), f("w"));
        let (y, height) = axis(r.top, r.bottom, f("y"), f("h"));
        let h = handle(row);
        let _ = ShowWindowAsync(h, SW_RESTORE);
        SetWindowPos(
            h,
            None,
            x,
            y,
            w,
            height,
            SWP_NOZORDER | SWP_NOACTIVATE | SWP_ASYNCWINDOWPOS,
        )
        .map_err(|e| e.to_string())?;
        if l["state"] == "max" {
            let _ = ShowWindowAsync(h, SW_MAXIMIZE);
        } else if l["state"] == "min" {
            let _ = ShowWindowAsync(h, SW_MINIMIZE);
        }
    }
    Ok(())
}
#[test]
fn clamp_to_display() {
    assert_eq!(axis(-1000, 0, 1.2, 0.5), (-500, 500));
    assert_eq!(axis(0, 800, -1., 2.), (0, 800))
}
