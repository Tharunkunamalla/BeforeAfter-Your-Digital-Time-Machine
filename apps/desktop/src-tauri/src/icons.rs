use crate::{capture::system, storage::Result};
use serde_json::Value;
use std::{os::windows::process::CommandExt, path::Path, process::Command};

pub fn icons(args: Value) -> Result<Value> {
    let paths: Vec<&str> = args
        .as_array()
        .ok_or("Invalid icon request")?
        .iter()
        .filter_map(Value::as_str)
        .filter(|p| {
            p.len() < 500
                && Path::new(p).is_absolute()
                && !p.starts_with(['\\', '/'])
                && p.to_ascii_lowercase().ends_with(".exe")
        })
        .take(32)
        .collect();
    if paths.is_empty() {
        return Ok(serde_json::json!({}));
    }
    // Pass data separately. The PowerShell source is constant.
    let script = r#"
      [Console]::OutputEncoding=[Text.Encoding]::UTF8
      Add-Type -AssemblyName System.Drawing
      $result=@{}
      foreach($p in (ConvertFrom-Json $env:BEFOREAFTER_ICON_PATHS)) {
        try {
          $icon=[Drawing.Icon]::ExtractAssociatedIcon($p)
          $bitmap=$icon.ToBitmap()
          $stream=[IO.MemoryStream]::new()
          $bitmap.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
          $result[$p]=[Convert]::ToBase64String($stream.ToArray())
          $bitmap.Dispose();$icon.Dispose();$stream.Dispose()
        } catch {}
      }
      ConvertTo-Json -InputObject $result -Compress
    "#;
    let output = Command::new(system("WindowsPowerShell\\v1.0\\powershell.exe"))
        .args(["-NoProfile", "-NonInteractive", "-Command", script])
        .env(
            "BEFOREAFTER_ICON_PATHS",
            serde_json::json!(paths).to_string(),
        )
        .creation_flags(0x08000000)
        .output()
        .map_err(|e| e.to_string())?;
    serde_json::from_slice(&output.stdout).map_err(|_| "No application icons available".into())
}
