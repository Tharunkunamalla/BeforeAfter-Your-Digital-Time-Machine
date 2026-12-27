param([string]$Installer="$PSScriptRoot\..\apps\desktop\src-tauri\target\release\bundle\nsis\BeforeAfter_0.1.0_x64-setup.exe")
$ErrorActionPreference='Stop'
$source=(Resolve-Path -LiteralPath $Installer).Path
if ([IO.Path]::GetExtension($source) -ne '.exe') {throw 'Expected an NSIS installer'}
$previous=$env:VITE_DOWNLOAD_URL
Push-Location "$PSScriptRoot\.."
try {
    $env:VITE_DOWNLOAD_URL='./BeforeAfter-setup.exe'
    node node_modules/vite/bin/vite.js build apps/web
    if($LASTEXITCODE){throw 'Website build failed'}
    Copy-Item -LiteralPath $source -Destination apps/web/dist/BeforeAfter-setup.exe
    Get-FileHash apps/web/dist/BeforeAfter-setup.exe -Algorithm SHA256
} finally {
    $env:VITE_DOWNLOAD_URL=$previous
    Pop-Location
}
