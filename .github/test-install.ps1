# Performs a real installation with RL Career Hub and BakkesMod. Only for clean throwaway PCs such as GitHub Actions runners.
param([Parameter(Mandatory)][string]$Setup)
$ErrorActionPreference = 'Stop'
if (-not $env:GITHUB_ACTIONS) { throw 'GitHub Actions only: this script would change an existing installation here.' }
# As an annotation on the run, because the log itself is only visible when signed in.
trap { Write-Host "::error title=Install::$("$_" -replace '\r?\n', '%0A')"; exit 1 }

function Aufruf([string[]]$argumente) {
  # Not -Wait: that would also wait for anything a third-party setup starts on the side.
  $p = Start-Process $Setup -ArgumentList $argumente -PassThru -RedirectStandardError errors.txt
  $null = $p.Handle # without this ExitCode stays empty
  if (-not $p.WaitForExit(15 * 60 * 1000)) { $p.Kill(); throw "Takes too long: $argumente" }
  if ($p.ExitCode -ne 0) { throw "$argumente exited with $($p.ExitCode): $(Get-Content errors.txt -Raw)" }
}
function Soll($bedingung, $text) { if (-not $bedingung) { throw $text }; Write-Host "ok: $text" }

$ziel = 'C:\Test Folder\RL Hub Ultimate'
$hub = "$ziel\RL Career Hub\RL Career Hub.exe"
$desktop = [Environment]::GetFolderPath('Desktop')
$start = [Environment]::GetFolderPath('Programs')

Aufruf '--silent', "`"$ziel`"", '--sprache', 'de'
Soll (Test-Path "$ziel\RL Hub Ultimate.exe") 'RL Hub Ultimate is installed'
Soll (Test-Path "$ziel\addon\main.js") 'the addon is unpacked'
Soll (Test-Path "$ziel\addon\ultimatereplays.dll") 'the replays plugin comes along'
Soll (Test-Path $hub) 'RL Career Hub was installed along with it'
Soll (Test-Path "$((Get-ItemProperty 'HKCU:\Software\BakkesMod').InstallPath)\BakkesMod.exe") 'BakkesMod was installed along with it'
Soll (Test-Path "$desktop\RL Hub Ultimate.lnk") 'the icon is on the desktop'
Soll (-not (Test-Path "$desktop\RL Career Hub.lnk")) 'there is only one icon'
Soll ((Get-Content "$env:APPDATA\rl-career-hub\language.json" -Raw | ConvertFrom-Json).language -eq 'de') 'the language applies to the whole hub'

Aufruf '--entfernen', "`"$ziel`"", '--still'
Soll (-not (Test-Path "$ziel\addon")) 'the addon is removed'
Soll (-not (Test-Path "$ziel\RL Hub Ultimate.exe")) 'RL Hub Ultimate is removed'
Soll (-not (Test-Path "$desktop\RL Hub Ultimate.lnk")) 'the icon is removed'
Soll (Test-Path $hub) 'RL Career Hub stays'
Soll (Test-Path "$start\RL Career Hub.lnk") 'RL Career Hub is in the start menu'
