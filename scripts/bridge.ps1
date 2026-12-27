param(
 [Parameter(Mandatory)][ValidatePattern('^[a-p]{32}$')][string]$ExtensionId,
 [string]$HostExe = "$PSScriptRoot\..\apps\desktop\src-tauri\target\release\redock-host.exe",
 [switch]$Remove
)
$ErrorActionPreference='Stop'
$folder=Join-Path $env:LOCALAPPDATA 'ReDock\Bridge'
$manifest=Join-Path $folder 'bridge.json'
$keys='Google\Chrome','Microsoft\Edge','BraveSoftware\Brave-Browser' | ForEach-Object {"HKCU:\Software\$_\NativeMessagingHosts\dev.redock.bridge"}
if($Remove){
 foreach($key in $keys){if((Test-Path $key) -and (Get-Item $key).GetValue('') -eq $manifest){Remove-Item -LiteralPath $key}}
 foreach($file in 'bridge.json','redock-host.exe','redock-host.origin'){
 $path=Join-Path $folder $file
 if(Test-Path $path){Remove-Item -LiteralPath $path}
 }
 return
}
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$exe=Join-Path $folder 'redock-host.exe'
Copy-Item -LiteralPath $HostExe -Destination $exe -Force
$origin="chrome-extension://$ExtensionId/"
[IO.File]::WriteAllText((Join-Path $folder 'redock-host.origin'),$origin)
[IO.File]::WriteAllText($manifest,(@{name='dev.redock.bridge';description='ReDock local bridge';path=$exe;type='stdio';allowed_origins=@($origin)}|ConvertTo-Json))
foreach($key in $keys){New-Item -Path $key -Force | Out-Null; Set-Item -Path $key -Value $manifest}
