// Invoke production registration without requiring a WebView in the hosted service session.
#[path = "../../apps/desktop/src-tauri/src/bridge.rs"]
mod bridge;
mod storage {
    pub type Result<T> = std::result::Result<T, String>;
}
mod capture {
    pub fn system(name: &str) -> std::path::PathBuf {
        std::path::PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("System32").join(name)
    }
}
fn main() {
    assert_eq!(std::env::var("GITHUB_ACTIONS").as_deref(), Ok("true"));
    assert!(bridge::installed().as_array().unwrap().iter().any(|x| x=="Chrome"));
    println!("{}",bridge::connect("Chrome").unwrap());
}
