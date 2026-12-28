use crate::{library, storage::*};
use serde_json::Value;
use std::sync::{Mutex, OnceLock};
use tauri::{Emitter, WebviewWindow};
use winreg::{enums::HKEY_CURRENT_USER, RegKey};

const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
static WINDOW: OnceLock<WebviewWindow> = OnceLock::new();
static CACHE: Mutex<Option<Value>> = Mutex::new(None);

pub fn startup(enabled: bool) -> Result<()> {
    let (key, _) = RegKey::predef(HKEY_CURRENT_USER).create_subkey(RUN)
        .map_err(|e| e.to_string())?;
    if enabled {
        let exe = std::env::current_exe().map_err(|e| e.to_string())?;
        key.set_value("ReDock", &format!(r#""{}" --login"#, exe.display()))
    } else {
        match key.delete_value("ReDock") {
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            other => other,
        }
    }.map_err(|e| e.to_string())
}

pub fn cache(row: Value) {
    *CACHE.lock().unwrap() = (!row.is_null()).then_some(row);
}

// Windows may stop WebView2 before the renderer can finish an async scan.
// Persist only the last filtered sample, separately from the active library.
fn checkpoint() -> Result<()> {
    let Some(row) = CACHE.lock().unwrap().clone() else { return Ok(()) };
    let conn = db()?;
    conn.busy_timeout(std::time::Duration::from_millis(250)).map_err(|e| e.to_string())?;
    put(&conn, "shutdown", &row)
}

pub fn recover(conn: &rusqlite::Connection) -> Result<Value> {
    let mut data = library::load(conn)?;
    let pending = get(conn, "shutdown")?;
    if !pending.is_null() {
        if let Some(items) = data["items"].as_array_mut() {
            if !items.iter().any(|item| item["id"] == pending["id"]) {
                let recovered = pending["id"].clone();
                items.insert(0, pending);
                library::save(conn, &data)?;
                // Only this load may offer the newly recovered session at login.
                data["recoveredId"] = recovered;
            }
        }
        conn.execute("DELETE FROM records WHERE id='shutdown'", []).map_err(|e| e.to_string())?;
    }
    Ok(data)
}

type Handler = unsafe extern "system" fn(isize, u32, usize, isize, usize, usize) -> isize;
#[link(name = "comctl32")]
extern "system" {
    fn SetWindowSubclass(hwnd: isize, handler: Handler, id: usize, data: usize) -> i32;
    fn DefSubclassProc(hwnd: isize, msg: u32, wp: usize, lp: isize) -> isize;
    fn RemoveWindowSubclass(hwnd: isize, handler: Handler, id: usize) -> i32;
}
#[link(name = "wtsapi32")]
extern "system" {
    fn WTSRegisterSessionNotification(hwnd: isize, flags: u32) -> i32;
    fn WTSUnRegisterSessionNotification(hwnd: isize) -> i32;
}

pub fn attach(window: WebviewWindow) -> Result<()> {
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0 as isize;
    WINDOW.set(window).map_err(|_| "Already attached")?;
    unsafe {
        if SetWindowSubclass(hwnd, handler, 1, 0) == 0 {
            return Err("Unable to monitor shutdown".into());
        }
        if WTSRegisterSessionNotification(hwnd, 0) == 0 {
            return Err("Unable to monitor Windows lock".into());
        }
    }
    Ok(())
}

unsafe extern "system" fn handler(h: isize, msg: u32, wp: usize, lp: isize, id: usize, _: usize) -> isize {
    match (msg, wp) {
        (0x02b1, 7) => { // WM_WTSSESSION_CHANGE / WTS_SESSION_LOCK
            if let Some(window) = WINDOW.get() { let _ = window.emit("action", "lock"); }
        }
        (0x0011, _) => { // WM_QUERYENDSESSION
            let _ = checkpoint();
        }
        (0x0016, 0) => { // Session end cancelled
            if let Ok(conn) = db() { let _ = conn.execute("DELETE FROM records WHERE id='shutdown'", []); }
        }
        (0x0082, _) => {
            WTSUnRegisterSessionNotification(h);
            RemoveWindowSubclass(h, handler, id);
        }
        _ => {}
    }
    DefSubclassProc(h, msg, wp, lp)
}

#[test]
fn shutdown_recovered_once_without_overwriting_library() {
    use serde_json::json;
    let conn = rusqlite::Connection::open_in_memory().unwrap();
    conn.execute_batch("CREATE TABLE records(id TEXT PRIMARY KEY,data BLOB)").unwrap();
    let mut row = json!({"id":"12345678-1234-1234-1234-123456789abc","name":"Manual","items":[]});
    library::save(&conn, &json!({"items":[row],"prefs":{},"collections":[]})).unwrap();
    row["id"] = json!("12345678-1234-1234-1234-123456789abd");
    row["name"] = json!("Before shutdown");
    put(&conn,"shutdown",&row).unwrap();
    let data = recover(&conn).unwrap();
    assert_eq!(data["items"][0],row);
    assert_eq!(data["items"][1]["name"],"Manual");
    assert_eq!(data["recoveredId"],row["id"]);
    let again = recover(&conn).unwrap();
    assert!(again["recoveredId"].is_null());
    assert_eq!(again["items"],data["items"]);
}
