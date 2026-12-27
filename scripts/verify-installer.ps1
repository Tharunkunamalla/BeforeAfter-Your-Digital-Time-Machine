# This drives interactive windows only on a disposable GitHub Windows runner.
$ErrorActionPreference='Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') { throw 'Hosted test VM required' }
$root=Join-Path $env:LOCALAPPDATA ReDock
if (Test-Path $root) { throw 'Expected a clean account' }
$setup=Get-Item 'package/apps/desktop/src-tauri/target/release/bundle/nsis/*-setup.exe'
New-Item -ItemType Directory wizard-review | Out-Null
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;
using System.Text;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public class Wizard {
    public delegate bool Callback(IntPtr w,IntPtr param);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback fn, IntPtr p);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent,Callback fn,IntPtr p);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
    [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr w);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr w,StringBuilder b,int n);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int SendMessage(IntPtr w,int msg,int n,StringBuilder s);
    [DllImport("user32.dll")] public static extern int SendMessage(IntPtr w,int msg,int a,int b);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr w,int msg,int a,int b);
    [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr w,int id);
    [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr w,IntPtr hdc,int flags);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr w,[Out] int[] rect);
    public static IntPtr Find(){
        IntPtr result=IntPtr.Zero;
        EnumWindows((w,p)=>{
            var s=new StringBuilder(256);
            GetWindowText(w,s,256);
            if(IsWindowVisible(w) && s.ToString().StartsWith("ReDock") && GetDlgItem(w,1)!=IntPtr.Zero){result=w;return false;}
            return true;
        },IntPtr.Zero);return result;
    }
    public static string Text(IntPtr w){
        var s=new StringBuilder(512);SendMessage(w,13,512,s);return s.ToString().Replace("&","");
    }
    public static IntPtr[] Children(IntPtr w){
        var result=new List<IntPtr>();
        EnumChildWindows(w,(c,p)=>{if(IsWindowVisible(c))result.Add(c);return true;},IntPtr.Zero);
        return result.ToArray();
    }
}
"@
function Get-WizardPage([string]$name) {
    $deadline=(Get-Date).AddSeconds(75)
    do {
        Start-Sleep -Milliseconds 350
        $w=[Wizard]::Find()
        $button=[Wizard]::GetDlgItem($w,1)
        if ((Get-Date) -gt $deadline){throw "Wizard timeout at $name"}
    } until ($w -and $button -and [Wizard]::IsWindowEnabled($button))
    Start-Sleep -Milliseconds 400
    $rect=[int[]]::new(4)
    [void][Wizard]::GetWindowRect($w,$rect)
    $image=[Drawing.Bitmap]::new(($rect[2]-$rect[0]),($rect[3]-$rect[1]))
    $g=[Drawing.Graphics]::FromImage($image)
    $dc=$g.GetHdc()
    try { [void][Wizard]::PrintWindow($w,$dc,2) }
    finally { $g.ReleaseHdc($dc); $g.Dispose() }
    $image.Save((Join-Path $pwd "wizard-review/$name.png"),[Drawing.Imaging.ImageFormat]::Png)
    $image.Dispose()
    $labels=([Wizard]::Children($w) | ForEach-Object {[Wizard]::Text($_)}) -join ' '
    Write-Host "$name $labels"
    if($labels -match 'Nullsoft|Powered by NSIS'){throw 'Unexpected wizard branding'}
    $caption=[Wizard]::Text($button)
    if($caption -match 'Finish'){
        foreach($c in [Wizard]::Children($w)){
            if([Wizard]::Text($c) -match 'Run ReDock|Launch ReDock|desktop shortcut'){
                if ([Wizard]::SendMessage($c,240,0,0) -eq 1) { [void][Wizard]::SendMessage($c,245,0,0) }
            }
        }
    }
    if($caption -notmatch 'Next|Install|Finish|Close|OK'){throw "Unexpected wizard step $caption"}
    [void][Wizard]::PostMessage($w,273,1,0)
    Start-Sleep -Milliseconds 750
    return $caption
}
# Visible windows are the subject of the screenshot and button interaction tests.
$process=Start-Process -FilePath $setup.FullName -PassThru
foreach($page in 1..6){
    $action=Get-WizardPage "setup-$page"
    if($action -match 'Finish|Close'){break}
}
$exited=$process.WaitForExit(10000)
Write-Host "Setup exited=$exited, code=$($process.ExitCode)"
if(!$exited){
  $handle=[Wizard]::Find()
  if($handle){Write-Host (([Wizard]::Children($handle)|ForEach-Object {[Wizard]::Text($_)}) -join " ")}
  Get-Process | Where-Object MainWindowTitle | Select-Object Name,MainWindowTitle
  throw "Setup did not finish"
}
if($process.ExitCode -ne 0){throw "Setup failed with exit code $($process.ExitCode)"}
foreach($file in 'redock.exe','uninstall.exe','BrowserExtension\manifest.json','Bridge\redock-host.exe'){
    if(!(Test-Path (Join-Path $root $file))){throw "Missing $file"}
}
foreach($path in $setup.FullName,"$root\uninstall.exe"){
    $icon=[Drawing.Icon]::ExtractAssociatedIcon($path)
    $icon.ToBitmap().Save((Join-Path $pwd ("wizard-review/"+[IO.Path]::GetFileName($path)+".png")),[Drawing.Imaging.ImageFormat]::Png)
    $icon.Dispose()
}
$marker=Join-Path $root 'library.db'
if(Test-Path $marker){throw 'Expected a fresh library path'}
Set-Content $marker 'preserve-me'
Start-Process -FilePath "$root\uninstall.exe"
[void](Get-WizardPage 'uninstall-confirm')
[void](Get-WizardPage 'uninstall-complete')
Start-Sleep -Seconds 3
if((Test-Path "$root\redock.exe") -or (Test-Path "$root\uninstall.exe")){throw 'Application files remain'}
if((Get-Content -LiteralPath $marker -Raw).Trim() -cne 'preserve-me'){throw 'Library was modified'}
# Keep the test marker as evidence without blocking the next test's SQLite database.
Move-Item -LiteralPath $marker -Destination (Join-Path $pwd 'wizard-review/preserved-marker.txt')
Write-Host 'Installation, removal, and library preservation passed'

