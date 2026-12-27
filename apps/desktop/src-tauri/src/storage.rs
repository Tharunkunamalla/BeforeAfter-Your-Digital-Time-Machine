use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;
use windows::Win32::{
    Foundation::{LocalFree, HLOCAL},
    Security::Cryptography::*,
};
pub type Result<T> = std::result::Result<T, String>;
pub fn db() -> Result<Connection> {
    let root = std::path::PathBuf::from(
        std::env::var_os("LOCALAPPDATA").ok_or("No local data directory")?,
    )
    .join("ReDock");
    // Keep existing libraries in place, including any SQLite WAL files.
    let legacy = root.with_file_name("BeforeAfter");
    let path = if !root.join("library.db").exists() && legacy.join("library.db").is_file() {
        legacy
    } else {
        root
    };
    std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    let db = Connection::open(path.join("library.db")).map_err(|e| e.to_string())?;
    db.execute_batch("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,data BLOB NOT NULL); PRAGMA user_version=1;").map_err(|e|e.to_string())?;
    Ok(db)
}
fn protect(bytes: &mut [u8], encrypt: bool) -> Result<Vec<u8>> {
    let src = CRYPT_INTEGER_BLOB {
        cbData: bytes.len() as u32,
        pbData: bytes.as_mut_ptr(),
    };
    let mut dst = CRYPT_INTEGER_BLOB::default();
    unsafe {
        if encrypt {
            CryptProtectData(&src, None, None, None, None, 1, &mut dst)
        } else {
            CryptUnprotectData(&src, None, None, None, None, 1, &mut dst)
        }
        .map_err(|e| e.to_string())?;
        let out = std::slice::from_raw_parts(dst.pbData, dst.cbData as usize).to_vec();
        let _ = LocalFree(HLOCAL(dst.pbData.cast()));
        Ok(out)
    }
}
pub fn put(c: &Connection, id: &str, data: &Value) -> Result<()> {
    let mut bytes = serde_json::to_vec(data).map_err(|e| e.to_string())?;
    if bytes.len() > 8_000_000 {
        return Err("Record exceeds 8 MB".into());
    }
    c.execute(
        "INSERT OR REPLACE INTO records VALUES(?1,?2)",
        params![id, protect(&mut bytes, true)?],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}
pub fn get(c: &Connection, id: &str) -> Result<Value> {
    let raw: Option<Vec<u8>> = c
        .query_row("SELECT data FROM records WHERE id=?1", [id], |r| r.get(0))
        .optional()
        .map_err(|e| e.to_string())?;
    match raw {
        Some(mut bytes) => {
            serde_json::from_slice(&protect(&mut bytes, false)?).map_err(|e| e.to_string())
        }
        None => Ok(Value::Null),
    }
}
pub fn now() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
#[test]
fn private_roundtrip() {
    let c = Connection::open_in_memory().unwrap();
    c.execute_batch("CREATE TABLE records(id TEXT PRIMARY KEY,data BLOB)")
        .unwrap();
    put(&c, "test", &Value::from("secret")).unwrap();
    assert_eq!(get(&c, "test").unwrap(), "secret");
}
