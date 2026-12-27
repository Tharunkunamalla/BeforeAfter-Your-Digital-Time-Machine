param(
 [Parameter(Mandatory)][ValidatePattern('^[a-p]{32}$')][string]$ExtensionId,
 [string]$HostExe = "$PSScriptRoot\..\apps\desktop\src-tauri\target\release\beforeafter-host.exe",
 [switch]$Remove
)
$ErrorActionPreference='Stop'
$folder=Join-Path $env:LOCALAPPDATA 'BeforeAfter\Bridge'
$manifest=Join-Path $folder 'bridge.json'
$keys='Google\Chrome','Microsoft\Edge','BraveSoftware\Brave-Browser' | ForEach-Object {"HKCU:\Software\$_\NativeMessagingHosts\dev.beforeafter.bridge"}
if($Remove){
 foreach($key in $keys){if((Test-Path $key) -and (Get-Item $key).GetValue('') -eq $manifest){Remove-Item -LiteralPath $key}}
 foreach($file in 'bridge.json','beforeafter-host.exe','beforeafter-host.origin'){
 $path=Join-Path $folder $file
 if(Test-Path $path){Remove-Item -LiteralPath $path}
 }
 return
}
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$exe=Join-Path $folder 'beforeafter-host.exe'
Copy-Item -LiteralPath $HostExe -Destination $exe -Force
$origin="chrome-extension://$ExtensionId/"
[IO.File]::WriteAllText((Join-Path $folder 'beforeafter-host.origin'),$origin)
[IO.File]::WriteAllText($manifest,(@{name='dev.beforeafter.bridge';description='BeforeAfter local bridge';path=$exe;type='stdio';allowed_origins=@($origin)}|ConvertTo-Json))
foreach($key in $keys){New-Item -Path $key -Force | Out-Null; Set-Item -Path $key -Value $manifest}
