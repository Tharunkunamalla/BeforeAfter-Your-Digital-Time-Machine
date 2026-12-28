use crate::{capture::system,storage::Result};
use serde_json::{json,Value};
use std::{path::{Path,PathBuf},process::Command,os::windows::process::CommandExt,fs};

const ORIGIN:&str="chrome-extension://jjicpimohbjhjdpjjgdcjhcgjkjkomkl/";
const BROWSERS:[(&str,&str,&str);3]=[
 ("Chrome",r"Google\Chrome","chrome.exe"),
 ("Edge",r"Microsoft\Edge","msedge.exe"),
 ("Brave",r"BraveSoftware\Brave-Browser","brave.exe")
];

fn find(vendor:&str,exe:&str)->Option<PathBuf>{
 ["ProgramFiles","ProgramFiles(x86)","LOCALAPPDATA"].iter()
 .filter_map(std::env::var_os)
 .map(|dir|PathBuf::from(dir).join(vendor).join("Application").join(exe))
 .find(|p|p.is_file())
}
pub fn installed()->Value{
 json!(BROWSERS.iter().filter(|(_,v,e)|find(v,e).is_some()).map(|(n,_,_)|n).collect::<Vec<_>>())
}
pub fn launch(name: &str, open: &[Value]) -> Result<Value> {
    let name = if name == "Chromium" { "Chrome" } else { name };
    let (_, vendor, exe) = BROWSERS.iter().find(|(n, _, _)| *n == name)
        .ok_or("Unsupported browser")?;
    if open.iter().any(|row| Path::new(row["path"].as_str().unwrap_or(""))
        .file_name().and_then(|file|file.to_str()).is_some_and(|file| file.eq_ignore_ascii_case(exe))) {
        return Ok(false.into());
    }
    let browser = find(vendor, exe).ok_or("Browser unavailable")?;
    Command::new(browser).spawn().map_err(|e| e.to_string())?;
    Ok(true.into())
}
fn prepare(root:&Path,folder:&Path)->Result<PathBuf>{
 let source=root.join("Bridge/redock-host.exe");
 let extension=root.join("BrowserExtension");
 if !source.is_file()||!extension.join("manifest.json").is_file(){
 return Err("Install the full ReDock Windows bundle to enable browser setup.".into())
 }
 fs::create_dir_all(folder).map_err(|e|e.to_string())?;
 let host=folder.join("redock-host.exe");
 if !host.exists() || fs::read(&source).ok()!=fs::read(&host).ok(){
 fs::copy(&source,&host).map_err(|_|"Close connected browsers and try again.")?;
 }
 fs::write(host.with_extension("origin"),ORIGIN).map_err(|e|e.to_string())?;
 let manifest=folder.join("bridge.json");
 let data=json!({"name":"dev.redock.bridge","description":"ReDock local bridge","path":host,"type":"stdio","allowed_origins":[ORIGIN]});
 fs::write(&manifest,data.to_string()).map_err(|e|e.to_string())?;
 Ok(manifest)
}
pub fn connect(name:&str)->Result<Value>{
 let (_,vendor,exe)=BROWSERS.iter().find(|(n,_,_)|*n==name).ok_or("Choose an installed browser")?;
 let browser=find(vendor,exe).ok_or("Browser unavailable")?;
 let app=std::env::current_exe().map_err(|e|e.to_string())?;
 let root=app.parent().ok_or("Installation missing")?;
 let folder=PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Local storage unavailable")?).join("ReDock/Bridge");
 let manifest=prepare(root,&folder)?;
 let key=format!(r"HKCU\Software\{}\NativeMessagingHosts\dev.redock.bridge",vendor);
 let status=Command::new(system("reg.exe")).args(["add",&key,"/ve","/t","REG_SZ","/d"]).arg(manifest).arg("/f").creation_flags(0x08000000).status().map_err(|e|e.to_string())?;
 if !status.success(){return Err("Windows could not register the browser connection.".into())}
 let extension=root.join("BrowserExtension");
 let _=Command::new(browser).arg(match name{"Edge"=>"edge://extensions/","Brave"=>"brave://extensions/",_=>"chrome://extensions/"}).spawn();
 Ok(json!(extension))
}
#[test]
fn restricted_origin_and_packaging(){
 let dir=std::env::temp_dir().join(format!("ba-bridge-{}",crate::storage::now()));
 let out=dir.join("output");
 assert!(prepare(&dir,&out).is_err());
 fs::create_dir_all(dir.join("BrowserExtension")).unwrap();
 fs::create_dir_all(dir.join("Bridge")).unwrap();
 fs::write(dir.join("BrowserExtension/manifest.json"),"{}").unwrap();
 fs::write(dir.join("Bridge/redock-host.exe"),b"test").unwrap();
 let manifest=prepare(&dir,&out).unwrap();
 let m:Value=serde_json::from_slice(&fs::read(manifest).unwrap()).unwrap();
 assert_eq!(m["allowed_origins"],json!([ORIGIN]));
 assert_eq!(fs::read_to_string(out.join("redock-host.origin")).unwrap(),ORIGIN);
 assert!(connect("unlisted").is_err());
 assert!(launch("unlisted", &[]).is_err());
 assert_eq!(launch("Chromium", &[json!({"path":"Chrome.exe"})]).unwrap(), false);
}
