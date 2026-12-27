use serde_json::Value;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

static LATEST: Mutex<Value> = Mutex::new(Value::Null);

// A short, low-amplitude sine pulse. Keep the WAV alive until synchronous
// playback finishes on a worker thread. Never change the system volume.
fn chime(warning: bool) {
    #[link(name = "winmm")]
    extern "system" {
        fn PlaySoundW(sound: *const u8, module: usize, flags: u32) -> i32;
    }
    let mut wav = b"RIFF\0\0\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0".to_vec();
    let rate = 24000u32;
    let count = rate / 5;
    wav[4..8].copy_from_slice(&(36 + count * 2).to_le_bytes());
    wav.extend(rate.to_le_bytes());
    wav.extend((rate * 2).to_le_bytes());
    wav.extend(b"\x02\0\x10\0data");
    wav.extend((count * 2).to_le_bytes());
    let frequency = if warning { 440.0 } else { 740.0 };
    for i in 0..count {
        let t = i as f32 / rate as f32;
        let envelope = (t * 180.0).min(1.0) * (-26.0 * t).exp();
        let wave = (std::f32::consts::TAU * frequency * t).sin();
        wav.extend(((wave * envelope * 3800.0) as i16).to_le_bytes());
    }
    unsafe { PlaySoundW(wav.as_ptr(), 0, 0x0004 | 0x0002); } // MEMORY | NODEFAULT
}

#[tauri::command]
pub async fn notify(app: AppHandle, message: Value, popup: bool, sound: bool) -> tauri::Result<()> {
    if sound {
        let warning = message["warning"] == true;
        tauri::async_runtime::spawn_blocking(move || chime(warning));
    }
    if !popup { return Ok(()); }
    *LATEST.lock().unwrap() = message;
    if let Some(w) = app.get_webview_window("feedback") {
        w.eval("window.dispatchEvent(new Event('feedback'))")?;
    } else {
        WebviewWindowBuilder::new(&app, "feedback", WebviewUrl::App("index.html".into()))
            .title("ReDock notification")
            .visible(false)
            .focused(false)
            .focusable(false)
            .always_on_top(true)
            .decorations(false)
            .resizable(false)
            .skip_taskbar(true)
            .inner_size(366.0, 94.0)
            .build()?;
    }
    Ok(())
}

#[tauri::command]
pub async fn present(window: WebviewWindow) -> tauri::Result<Value> {
    if window.label() != "feedback" { return Ok(Value::Null); }
    if let Some(monitor) = window.primary_monitor()? {
        let area = monitor.work_area();
        let size = window.outer_size()?;
        let gap = (18.0 * monitor.scale_factor()) as i32;
        window.set_position(PhysicalPosition::new(
            area.position.x + area.size.width as i32 - size.width as i32 - gap,
            area.position.y + area.size.height as i32 - size.height as i32 - gap,
        ))?;
    }
    window.show()?;
    Ok(LATEST.lock().unwrap().clone())
}

#[tauri::command]
pub async fn dismiss(window: WebviewWindow, id: String) -> tauri::Result<()> {
    if window.label() == "feedback" && LATEST.lock().unwrap()["id"] == id {
        window.hide()?;
    }
    Ok(())
}
