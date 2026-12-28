#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod capture;
mod bridge;
mod icons;
mod library;
mod restore;
mod storage;
mod feedback;
mod lifecycle;
mod updates;
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use storage::*;
use tauri::{menu::MenuBuilder, tray::TrayIconBuilder, AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
static TRAY: AtomicBool = AtomicBool::new(true);
static SESSION_ERROR: std::sync::OnceLock<String> = std::sync::OnceLock::new();
static PALETTE: AtomicBool = AtomicBool::new(false);
fn action(app: &AppHandle, id: &str) {
    if let Some(w) = app.get_webview_window("main") {
        if id != "pause" && id != "snapshot" {
            let small = id == "switcher";
            if PALETTE.swap(small, Ordering::SeqCst) != small {
                let _ = w.set_min_size(Some(tauri::LogicalSize::new(
                    if small { 580. } else { 760. },
                    if small { 350. } else { 560. },
                )));
                let _ = w.set_decorations(!small);
                let _ = w.set_always_on_top(small);
                let _ = w.set_size(if small {
                    tauri::LogicalSize::new(670., 440.)
                } else {
                    tauri::LogicalSize::new(1120., 760.)
                });
                let _ = w.center();
            }
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_focus();
        }
        let _ = w.emit("action", id);
    }
}
#[tauri::command]
async fn configure(app: AppHandle, shortcuts: Vec<String>, tray: bool) -> Vec<String> {
    TRAY.store(tray, Ordering::Relaxed);
    let manager = app.global_shortcut();
    // Serialize configuration and leave unchanged Windows registrations alone.
    static ACTIVE: std::sync::Mutex<Vec<String>> = std::sync::Mutex::new(Vec::new());
    let mut active = ACTIVE.lock().unwrap_or_else(|e| e.into_inner());
    active.resize(5, String::new());
    for (i, old) in active.iter_mut().enumerate() {
        if !old.is_empty() && shortcuts.get(i) != Some(old) {
            let _ = manager.unregister(old.replace("Ctrl+", "Control+").as_str());
            old.clear();
        }
    }
    let mut failures = vec![];
    for (i, (key, id)) in shortcuts
        .iter()
        .zip(["capture", "restore", "switcher", "Timeline", "snapshot"])
        .enumerate()
    {
        if key.is_empty() || active[i] == *key { continue; }
        if manager
                .on_shortcut(key.replace("Ctrl+", "Control+").as_str(), move |app, _, event| {
                    if event.state() == ShortcutState::Pressed {
                        let handle = app.clone();
                        tauri::async_runtime::spawn_blocking(move || action(&handle, id));
                    }
                })
                .is_err()
        {
            failures.push(key.clone());
        } else {
            active[i] = key.clone();
        }
    }
    failures
}
#[tauri::command]
async fn display(app: AppHandle, mode: String) {
    match mode.as_str() {
        "hide" => {
            let _ = app.get_webview_window("main").unwrap().hide();
        }
        "quit" => app.exit(0),
        "home" => action(&app, "Home"),
        _ => {}
    }
}
fn run(op: &str, args: Value) -> Result<Value> {
    match op {
        "sessionError" => return Ok(json!(SESSION_ERROR.get())),
        "login" => return Ok(std::env::args_os().any(|arg| arg == "--login").into()),
        "startup" => {
            lifecycle::startup(args.as_bool().ok_or("Invalid startup setting")?)?;
            return Ok(Value::Null);
        }
        "checkpoint" => {
            lifecycle::cache(args);
            return Ok(Value::Null);
        }
        "browsers" => return Ok(bridge::installed()),
        "connect" => return bridge::connect(args.as_str().unwrap_or("")),
        "openBrowser" => return bridge::launch(args.as_str().unwrap_or(""), &capture::scan(false)?),
        "icons" => return icons::icons(args),
        "scan" => return capture::scan(args["folders"] != false).map(Value::Array),
        "restore" => {
            return restore::restore(
                args["item"].clone(),
                serde_json::from_value(args["used"].clone()).unwrap_or_default(),
                args["reuse"] != false,
            )
        }
        "minimize" => {
            return restore::minimize(
                serde_json::from_value(args).map_err(|_| "Invalid selection")?,
            )
            .map(|_| Value::Null)
        }
        "pick" => {
            let d = rfd::FileDialog::new();
            let file = match args.as_str().unwrap_or("") {
                "Folder" | "Project" => d.pick_folder(),
                "App" => d.add_filter("Application", &["exe"]).pick_file(),
                "Import" => d.add_filter("ReDock", &["baworkspace"]).pick_file(),
                _ => d.pick_file(),
            };
            if let Some(p) = file {
                if args == "Import" {
                    if p.metadata().map_err(|_| "Missing file")?.len() > 200000 {
                        return Err("File too large".into());
                    }
                    return std::fs::read_to_string(p)
                        .map(Value::from)
                        .map_err(|_| "Invalid file".into());
                }
                return Ok(p.to_string_lossy().to_string().into());
            }
            return Ok(Value::Null);
        }
        "export" => {
            if let Some(p) = rfd::FileDialog::new()
                .set_file_name("Shared.baworkspace")
                .save_file()
            {
                if p.extension().is_none_or(|e| e != "baworkspace") {
                    return Err("Use .baworkspace extension".into());
                }
                std::fs::write(p, args.as_str().ok_or("Invalid content")?)
                    .map_err(|e| e.to_string())?;
                return Ok(true.into());
            }
            return Ok(false.into());
        }
        _ => {}
    }
    let mut db = db()?;
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(|e| e.to_string())?;
    let result = match op {
        "load" => lifecycle::recover(&tx)?,
        "save" => {
            library::save(&tx, &args["data"])?;
            if let Some(keys) = args["consumed"].as_array() {
                for k in keys {
                    let key = k
                        .as_str()
                        .filter(|s| s.starts_with("browser-"))
                        .ok_or("Invalid key")?;
                    let mut v = get(&tx, key)?;
                    v["pending"] = Value::Null;
                    put(&tx, key, &v)?;
                }
            }
            Value::Null
        }
        "browser" => {
            let mut s = tx
                .prepare("SELECT id FROM records WHERE id LIKE 'browser-%'")
                .map_err(|e| e.to_string())?;
            let mut profiles = json!({});
            for key in s
                .query_map([], |r| r.get::<_, String>(0))
                .map_err(|e| e.to_string())?
            {
                let k = key.map_err(|e| e.to_string())?;
                let mut v = get(&tx, &k)?;
                if now().saturating_sub(v["seen"].as_u64().unwrap_or(0)) > 60000 {
                    v["tabs"] = Value::Null
                }
                profiles[k] = v;
            }
            let size: i64 = tx
                .query_row(
                    "SELECT page_count*page_size FROM pragma_page_count(),pragma_page_size()",
                    [],
                    |r| r.get(0),
                )
                .map_err(|e| e.to_string())?;
            json!({"profiles":profiles,"size":size})
        }
        "queue" => {
            let key = format!(
                "browser-{}",
                args["profile"].as_str().ok_or("Missing profile")?
            );
            let mut v = get(&tx, &key)?;
            if now().saturating_sub(v["seen"].as_u64().unwrap_or(0)) > 60000 {
                return Err("Browser offline".into());
            }
            if v["job"]["expires"].as_u64().unwrap_or(0) > now() {
                return Err("Browser busy".into());
            }
            v["job"] = args;
            put(&tx, &key, &v)?;
            Value::Null
        }
        "erase" => {
            lifecycle::startup(false)?;
            lifecycle::cache(Value::Null);
            tx.execute("DELETE FROM records", [])
                .map_err(|e| e.to_string())?;
            Value::Null
        }
        _ => return Err("Unknown operation".into()),
    };
    tx.commit().map_err(|e| e.to_string())?;
    Ok(result)
}
#[tauri::command]
async fn native(op: String, args: Value) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move || run(&op, args))
        .await
        .map_err(|e| e.to_string())?
}
fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            action(app, "Home")
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![native, configure, display, feedback::notify, feedback::present, feedback::dismiss, updates::check_update, updates::install_update])
        .setup(|app| {
            if let Err(message) = lifecycle::attach(app.get_webview_window("main").unwrap()) {
                let _ = SESSION_ERROR.set(message);
            }
            let menu = MenuBuilder::new(app)
                .text("Home", "Open ReDock")
                .text("capture", "Capture workspace")
                .text("restore", "Restore last")
                .text("Workspaces", "Recent workspaces")
                .text("pause", "Pause / resume snapshots")
                .text("Settings", "Settings")
                .separator()
                .text("quit", "Quit")
                .build()?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => app.exit(0),
                    id => action(app, id),
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|w, e| match e {
            _ if w.label() != "main" => {}
            tauri::WindowEvent::CloseRequested { api, .. } if TRAY.load(Ordering::Relaxed) => {
                api.prevent_close();
                let _ = w.hide();
            }
            tauri::WindowEvent::Focused(false) if PALETTE.load(Ordering::Relaxed) => {
                let _ = w.hide();
            }
            _ => {}
        })
        .run(tauri::generate_context!())
        .expect("Cannot start ReDock");
}
