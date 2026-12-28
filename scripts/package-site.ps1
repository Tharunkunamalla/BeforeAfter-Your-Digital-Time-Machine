param([string]$Installer="$PSScriptRoot\..\apps\desktop\src-tauri\target\release\bundle\nsis\ReDock_0.4.0_x64-setup.exe")
$ErrorActionPreference='Stop'
$source=(Resolve-Path -LiteralPath $Installer).Path
if ([IO.Path]::GetExtension($source) -ne '.exe') {throw 'Expected an NSIS installer'}
$previous=$env:VITE_DOWNLOAD_URL
Push-Location "$PSScriptRoot\.."
try {
    $env:VITE_DOWNLOAD_URL='./ReDock-setup.exe'
    node node_modules/vite/bin/vite.js build apps/web
    if($LASTEXITCODE){throw 'Website build failed'}
    Copy-Item -LiteralPath $source -Destination apps/web/dist/ReDock-setup.exe
    Get-FileHash apps/web/dist/ReDock-setup.exe -Algorithm SHA256
} finally {
    $env:VITE_DOWNLOAD_URL=$previous
    Pop-Location
}
