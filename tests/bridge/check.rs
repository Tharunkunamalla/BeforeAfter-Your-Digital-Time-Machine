// Invoke production registration without requiring a WebView in the hosted service session.
#[path = "../../apps/desktop/src-tauri/src/bridge.rs"]
mod bridge;
#[path = "../../apps/desktop/src-tauri/src/storage.rs"]
mod storage;
mod capture {
    pub fn system(name: &str) -> std::path::PathBuf {
        std::path::PathBuf::from(std::env::var_os("SystemRoot").unwrap()).join("System32").join(name)
    }
}
fn main() {
    assert_eq!(std::env::var("GITHUB_ACTIONS").as_deref(), Ok("true"));
    if let Some(profile) = std::env::args().nth(1) {
        let key = format!("browser-{profile}");
        let conn = storage::db().unwrap();
        let mut state = storage::get(&conn, &key).unwrap();
        let tabs = state["pending"]["tabs"].clone();
        assert_eq!(tabs[0]["path"], "https://example.org/fixture");
        state["job"] = serde_json::json!({"id":"resume","expires":storage::now()+60000,"items":tabs,"reuse":false});
        storage::put(&conn,&key,&state).unwrap();
        return;
    }
    assert!(bridge::installed().as_array().unwrap().iter().any(|x| x=="Chrome"));
    println!("{}",bridge::connect("Chrome").unwrap());
}
