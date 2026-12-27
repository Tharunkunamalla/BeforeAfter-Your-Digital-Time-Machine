use crate::storage::{get, put, Result};
use rusqlite::Connection;
use serde_json::{json, Value};
use std::collections::HashSet;

fn key(item: &Value) -> Result<String> {
    let id = item["id"]
        .as_str()
        .filter(|id| id.len() == 36 && id.chars().all(|c| c.is_ascii_hexdigit() || c == '-'))
        .ok_or("Missing workspace identifier")?;
    Ok(format!("space-{id}"))
}

// The index doubles as a small read-only view for the browser host.
// Older libraries with inline resources are upgraded on the next write.
pub fn load(db: &Connection) -> Result<Value> {
    let mut data = get(db, "library")?;
    if let Some(items) = data.get_mut("items").and_then(Value::as_array_mut) {
        for item in items {
            if item.get("items").is_none() {
                *item = get(db, &key(item)?)?;
                if item.is_null() {
                    return Err("Missing workspace record".into());
                }
            }
        }
    }
    Ok(data)
}

pub fn save(db: &Connection, data: &Value) -> Result<()> {
    let mut index = json!({"collections":data["collections"],"prefs":data["prefs"]});
    let mut summaries = Vec::new();
    let mut retained = HashSet::new();
    let previous = get(db, "library")?;
    for item in data["items"].as_array().ok_or("Missing workspace list")? {
        let id = key(item)?;
        if !retained.insert(id.clone()) {
            return Err("Duplicate workspace identifier".into());
        }
        if get(db, &id)? != *item {
            put(db, &id, item)?;
        }
        summaries.push(json!({"id":item["id"],"name":item["name"],"trash":item["trash"],"snapshot":item["snapshot"]}));
    }
    if let Some(old) = previous["items"].as_array() {
        for item in old {
            let id = key(item)?;
            if !retained.contains(&id) {
                db.execute("DELETE FROM records WHERE id=?1", [id])
                    .map_err(|e| e.to_string())?;
            }
        }
    }
    index["items"] = summaries.into();
    put(db, "library", &index)
}

#[test]
fn encrypted_library_lifecycle() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE records(id TEXT PRIMARY KEY,data BLOB)")
        .unwrap();
    let mut data = json!({"items":[{"id":"01234567-1234-1234-1234-012345678901","name":"QA","items":[{"kind":"App"}]}],"collections":[],"prefs":{"theme":"system"}});
    save(&db, &data).unwrap();
    assert_eq!(load(&db).unwrap(), data);
    assert!(get(&db, "library").unwrap()["items"][0]
        .get("items")
        .is_none());
    data["items"] = json!([]);
    save(&db, &data).unwrap();
    assert_eq!(
        db.query_row("SELECT count(*) FROM records", [], |r| r.get::<_, i64>(0))
            .unwrap(),
        1
    );
}

#[test]
fn empty_database_has_no_library() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE records(id TEXT PRIMARY KEY,data BLOB)").unwrap();
    assert_eq!(load(&db).unwrap(), Value::Null);
}
