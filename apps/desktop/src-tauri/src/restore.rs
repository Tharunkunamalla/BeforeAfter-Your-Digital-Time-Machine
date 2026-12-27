use crate::{capture::*, storage::Result};
use serde_json::Value;
use std::{path::Path, process::Command, thread::sleep, time::Duration};
use windows::{
    core::HSTRING,
    Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::*},
};
pub fn web(path: &str) -> bool {
    url::Url::parse(path).is_ok_and(|u| {
        matches!(u.scheme(), "http" | "https")
            && u.has_host()
            && u.username().is_empty()
            && u.password().is_none()
    })
}
fn open(path: &str) -> Result<String> {
    let result = unsafe {
        ShellExecuteW(
            None,
            &HSTRING::from("open"),
            &HSTRING::from(path),
            None,
            None,
            SW_SHOWNORMAL,
        )
    };
    if result.0 as isize > 32 {
        Ok("Open requested · unverified".into())
    } else {
        Err("Windows could not open this item".into())
    }
}
pub fn restore(item: Value, used: Vec<u64>, reuse: bool) -> Result<Value> {
    let path = item["path"].as_str().ok_or("Missing target")?;
    let kind = item["kind"].as_str().unwrap_or("");
    if kind == "Tab" && web(path) {
        return open(path).map(Value::from);
    }
    let p = Path::new(path);
    if !p.is_absolute() || path.starts_with("\\") || !p.exists() {
        return Err("Missing or non-local target".into());
    }
    let ext = p
        .extension()
        .unwrap_or_default()
        .to_string_lossy()
        .to_lowercase();
    let app = matches!(kind, "App" | "Terminal");
    if app && ext != "exe" {
        return Err("Expected a Windows application".into());
    }
    if kind == "Document"
        && matches!(
            ext.as_str(),
            "pdf"
                | "txt"
                | "docx"
                | "xlsx"
                | "pptx"
                | "png"
                | "jpg"
                | "jpeg"
                | "webp"
                | "md"
                | "gif"
        )
    {
        return open(path).map(Value::from);
    }
    if kind == "Project" && (p.is_dir() || ext == "code-workspace") {
        let code = Path::new(&std::env::var_os("LOCALAPPDATA").unwrap())
            .join("Programs/Microsoft VS Code/Code.exe");
        let code = if code.exists() {
            code
        } else {
            Path::new(&std::env::var_os("ProgramFiles").unwrap()).join("Microsoft VS Code/Code.exe")
        };
        Command::new(code)
            .arg(p)
            .spawn()
            .map_err(|_| "VS Code not found")?;
        return Ok("Project requested · unverified".into());
    }
    if !app && !(kind == "Folder" && p.is_dir()) {
        return Err("Unsupported target".into());
    }
    let matches = |v: &&Value| {
        v["path"]
            .as_str()
            .is_some_and(|s| s.eq_ignore_ascii_case(path))
            && !used.contains(&v["hwnd"].as_u64().unwrap_or_default())
    };
    let before = scan(!app)?;
    if reuse {
        if let Some(row) = before.iter().find(matches) {
            position(row, &item["layout"])?;
            return Ok(serde_json::json!({"status":"Existing window found","id":row["hwnd"]}));
        }
    }
    if app {
        let mut cmd = Command::new(p);
        if kind == "Terminal" {
            if let Some(dir) = item["directory"].as_str().filter(|d| !d.is_empty()) {
                if !Path::new(dir).is_dir() {
                    return Err("Working directory unavailable".into());
                }
                cmd.current_dir(dir);
            }
        }
        cmd.spawn().map_err(|e| e.to_string())?;
    } else {
        open(path)?;
    }
    for _ in 0..5 {
        sleep(Duration::from_millis(450));
        if let Some(row) = scan(!app)?
            .iter()
            .filter(matches)
            .find(|v| !before.iter().any(|b| b["hwnd"] == v["hwnd"]))
        {
            position(row, &item["layout"])?;
            return Ok(serde_json::json!({"status":"New window found","id":row["hwnd"]}));
        }
    }
    Ok("Launch requested · window unverified".into())
}
pub fn minimize(keep: Vec<String>) -> Result<()> {
    for v in scan(true)? {
        if v["kind"] != "Unavailable" && !keep.iter().any(|p| v["path"] == *p) {
            unsafe {
                let _ = ShowWindowAsync(handle(&v), SW_MINIMIZE);
            }
        }
    }
    Ok(())
}
