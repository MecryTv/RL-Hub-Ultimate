# Installiert wirklich, samt RL Career Hub und BakkesMod. Nur für leere Wegwerf-PCs wie bei GitHub Actions.
param([Parameter(Mandatory)][string]$Setup)
$ErrorActionPreference = 'Stop'
if (-not $env:GITHUB_ACTIONS) { throw 'Nur für GitHub Actions: Das Skript würde hier eine vorhandene Installation ändern.' }
# Als Meldung am Lauf, das Protokoll selbst sieht man nur angemeldet.
trap { Write-Host "::error title=Installation::$("$_" -replace '\r?\n', '%0A')"; exit 1 }

function Aufruf([string[]]$argumente) {
  # Nicht -Wait: Das wartet auch auf alles, was ein fremdes Setup nebenbei startet.
  $p = Start-Process $Setup -ArgumentList $argumente -PassThru -RedirectStandardError fehler.txt
  $null = $p.Handle # ohne das bleibt ExitCode leer
  if (-not $p.WaitForExit(15 * 60 * 1000)) { $p.Kill(); throw "Dauert zu lange: $argumente" }
  if ($p.ExitCode -ne 0) { throw "$argumente endet mit $($p.ExitCode): $(Get-Content fehler.txt -Raw)" }
}
function Soll($bedingung, $text) { if (-not $bedingung) { throw $text }; Write-Host "ok: $text" }

$ziel = 'C:\Probe Ordner\RL Hub Ultimate'
$hub = "$ziel\RL Career Hub\RL Career Hub.exe"
$desktop = [Environment]::GetFolderPath('Desktop')
$start = [Environment]::GetFolderPath('Programs')

Aufruf '--silent', "`"$ziel`"", '--sprache', 'de'
Soll (Test-Path "$ziel\RL Hub Ultimate.exe") 'RL Hub Ultimate ist installiert'
Soll (Test-Path "$ziel\addon\main.js") 'Addon ist ausgepackt'
Soll (Test-Path $hub) 'RL Career Hub ist mitinstalliert'
Soll (Test-Path "$((Get-ItemProperty 'HKCU:\Software\BakkesMod').InstallPath)\BakkesMod.exe") 'BakkesMod ist mitinstalliert'
Soll (Test-Path "$desktop\RL Hub Ultimate.lnk") 'Symbol liegt auf dem Desktop'
Soll (-not (Test-Path "$desktop\RL Career Hub.lnk")) 'es gibt nur ein Symbol'
Soll ((Get-Content "$env:APPDATA\rl-career-hub\language.json" -Raw | ConvertFrom-Json).language -eq 'de') 'Sprache gilt für den ganzen Hub'

Aufruf '--entfernen', "`"$ziel`"", '--still'
Soll (-not (Test-Path "$ziel\addon")) 'Addon ist entfernt'
Soll (-not (Test-Path "$ziel\RL Hub Ultimate.exe")) 'RL Hub Ultimate ist entfernt'
Soll (-not (Test-Path "$desktop\RL Hub Ultimate.lnk")) 'Symbol ist entfernt'
Soll (Test-Path $hub) 'RL Career Hub bleibt'
Soll (Test-Path "$start\RL Career Hub.lnk") 'RL Career Hub steht im Startmenü'
