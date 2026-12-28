param(
    [Parameter(Mandatory)][string]$Installer,
    [Parameter(Mandatory)][string]$Key,
    [Parameter(Mandatory)][string]$OutputDirectory
)
# The private key and its DPAPI-protected password stay off the build runner.
$ErrorActionPreference = 'Stop'
$config = Get-Content -Raw "$PSScriptRoot\..\apps\desktop\src-tauri\tauri.conf.json" | ConvertFrom-Json
$version = $config.version
if ((Get-Content -Raw "$Key.pub").Trim() -cne $config.plugins.updater.pubkey) {
    throw 'Update key does not match the embedded public key'
}
if ((Get-Item -LiteralPath $Installer).Name -ne "ReDock_${version}_x64-setup.exe") {
    throw 'Expected a versioned x64 NSIS installer'
}
New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$asset = Join-Path $OutputDirectory 'ReDock-setup.exe'
Copy-Item -LiteralPath $Installer -Destination $asset
$password = Get-Content -Raw "$Key.dpapi"
$secret = ConvertTo-SecureString $password.Trim()
try {
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
    & "$PSScriptRoot\..\node_modules\.bin\tauri.cmd" signer sign -f $Key --app-version $version $asset | Out-Null
    if ($LASTEXITCODE) { throw 'Update signing failed' }
} finally {
    $env:TAURI_SIGNING_PRIVATE_KEY_PASSWORD = $null
    $secret.Dispose()
}
$signature = (Get-Content -Raw "$asset.sig").Trim()
if (!$signature) { throw 'Missing update signature' }
$manifest = @{
    version = $version
    platforms = @{
        'windows-x86_64' = @{
            signature = $signature
            url = "https://github.com/Tharunkunamalla/ReDock/releases/download/v$version/ReDock-setup.exe"
        }
    }
}
[IO.File]::WriteAllText((Join-Path $OutputDirectory 'latest.json'), ($manifest | ConvertTo-Json -Depth 4))
$mirror = Join-Path $OutputDirectory 'mirror'
$versionDir = Join-Path $mirror "v$version"
New-Item -ItemType Directory -Path $versionDir -Force | Out-Null
Copy-Item -LiteralPath $asset -Destination $versionDir
$manifest.platforms.'windows-x86_64'.url = "https://redock-updates.pages.dev/v$version/ReDock-setup.exe"
[IO.File]::WriteAllText((Join-Path $mirror 'latest.json'), ($manifest | ConvertTo-Json -Depth 4))
[IO.File]::WriteAllText((Join-Path $mirror '_headers'), "/latest.json`n  Cache-Control: no-store`n")
Get-FileHash -LiteralPath $asset -Algorithm SHA256
