use std::sync::Mutex;
use tauri::AppHandle;
use tauri_plugin_updater::{Update, UpdaterExt};

static READY: Mutex<Option<(Update, Vec<u8>)>> = Mutex::new(None);

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<String>, String> {
    if let Some((update, _)) = READY.lock().unwrap().as_ref() {
        return Ok(Some(update.version.clone()));
    }
    let updater = app.updater_builder().timeout(std::time::Duration::from_secs(60))
        .build().map_err(|e| e.to_string())?;
    let Some(update) = updater.check().await.map_err(|e| e.to_string())? else {
        return Ok(None);
    };
    let version = update.version.clone();
    let expected = format!("https://github.com/Tharunkunamalla/ReDock/releases/download/v{version}/ReDock-setup.exe");
    let mirror = format!("https://redock-updates.pages.dev/v{version}/ReDock-setup.exe");
    if update.download_url.as_str() != expected && update.download_url.as_str() != mirror {
        return Err("Unexpected update URL".into());
    }
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    *READY.lock().unwrap() = Some((update, bytes));
    Ok(Some(version))
}

#[tauri::command]
pub async fn install_update() -> Result<(), String> {
    let (update, bytes) = READY.lock().unwrap().take().ok_or("Check for updates first")?;
    update.install(bytes).map_err(|e| e.to_string())
}
