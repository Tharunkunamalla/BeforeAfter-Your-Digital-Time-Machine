#[path = "../desktop/src-tauri/src/storage.rs"]
mod storage;
use serde_json::{json, Value};
use std::io::{Read, Write};
use storage::*;
fn handle(msg: Value) -> Result<Value> {
    let mut db = db()?;
    let tx = db
        .transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)
        .map_err(|e| e.to_string())?;
    let profile = msg["profile"]
        .as_str()
        .filter(|s| s.len() == 36 && s.chars().all(|c| c.is_ascii_hexdigit() || c == '-'))
        .ok_or("Invalid profile")?;
    let library = get(&tx, "library")?;
    let mut response = json!({"workspaces":[],"domains":library["prefs"]["domains"],"enabled":library["prefs"]["browser"]!=false});
    if let Some(list) = library["items"].as_array() {
        response["workspaces"] = Value::Array(
            list.iter()
                .filter(|i| i["trash"] != true && i["snapshot"] != true)
                .take(100)
                .map(|i| json!({"id":i["id"],"name":i["name"]}))
                .collect(),
        );
    }
    let key = format!("browser-{profile}");
    let mut state = get(&tx, &key)?;
    let heartbeat = now().saturating_sub(state["seen"].as_u64().unwrap_or(0)) >= 6000;
    if let Some(name @ ("Chrome" | "Edge" | "Brave")) = msg["browser"].as_str() {
        state["browser"] = name.into();
    }
    let disabled = library["prefs"]["browser"] == false;
    let clear = disabled && !state["tabs"].is_null();
    if clear {
        state["tabs"] = Value::Null;
    }
    if heartbeat {
        state["seen"] = now().into();
    }
    if let Some(tabs) = msg["tabs"].as_array() {
        if library["prefs"]["browser"] == false {
            return Err("Browser capture disabled".into());
        }
        let mut clean = vec![];
        for t in tabs.iter().take(1000) {
            let mut u =
                url::Url::parse(t["path"].as_str().unwrap_or("")).map_err(|_| "Invalid tab")?;
            if !matches!(u.scheme(), "http" | "https")
                || !u.username().is_empty()
                || u.password().is_some()
            {
                continue;
            }
            u.set_fragment(None);
            let mut v = t.clone();
            v["path"] = u.as_str().into();
            v["kind"] = "Tab".into();
            v["profile"] = profile.into();
            if library["prefs"]["titles"] != true {
                v["name"] = u.host_str().unwrap_or("Website").into();
            }
            clean.push(v);
        }
        state["tabs"] = Value::Array(clean);
        state["captured"] = now().into();
        if msg["save"] == true {
            if state["tabs"].as_array().unwrap().is_empty() {
                return Err("No eligible tabs".into());
            }
            if !state["pending"].is_null() {
                return Err("Open ReDock to finish previous save".into());
            }
            state["pending"] = json!({"id":msg["id"],"name":msg["name"],"tabs":state["tabs"]});
        }
    }
    if msg["ack"].is_object() && msg["ack"]["id"].is_string() && msg["ack"]["id"] == state["job"]["id"] {
        state["ack"] = msg["ack"].clone();
        state["job"] = Value::Null
    }
    response["job"] = state["job"].clone();
    response["captured"] = state["captured"].clone();
    response["count"] = json!(state["tabs"].as_array().map_or(0, Vec::len));
    if heartbeat || clear || msg["tabs"].is_array() || msg["ack"].is_object() {
        put(&tx, &key, &state)?;
    }
    tx.commit().map_err(|e| e.to_string())?;
    Ok(response)
}
fn main() {
    let origin = std::env::args().nth(1).unwrap_or_default();
    let Ok(allowed) =
        std::fs::read_to_string(std::env::current_exe().unwrap().with_extension("origin"))
    else {
        return;
    };
    if origin != allowed.trim() {
        return;
    }
    let mut input = std::io::stdin().lock();
    let mut out = std::io::stdout().lock();
    loop {
        let mut len = [0; 4];
        if input.read_exact(&mut len).is_err() {
            break;
        }
        let size = u32::from_le_bytes(len) as usize;
        if size > 4_000_000 {
            break;
        }
        let mut bytes = vec![0; size];
        if input.read_exact(&mut bytes).is_err() {
            break;
        }
        let reply = serde_json::from_slice(&bytes)
            .map_err(|_| "Invalid message".to_owned())
            .and_then(handle)
            .unwrap_or_else(|e| json!({"error":e}));
        let data = reply.to_string();
        if data.len() > 1_000_000 {
            break;
        }
        if out
            .write_all(&(data.len() as u32).to_le_bytes())
            .and_then(|_| out.write_all(data.as_bytes()))
            .and_then(|_| out.flush())
            .is_err()
        {
            break;
        }
    }
}
