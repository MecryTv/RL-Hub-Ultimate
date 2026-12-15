# Builds the BakkesMod plugin into addon/ultimatereplays.dll, from where the EXE takes it along like every addon file.
# The SDK is the one BakkesMod ships, or a checkout of github.com/bakkesmodorg/BakkesModSDK (CI).
param([string]$Sdk = "$env:APPDATA\bakkesmod\bakkesmod\bakkesmodsdk")
$ErrorActionPreference = 'Stop'
$wurzel = Split-Path $PSScriptRoot
if (-not (Test-Path "$Sdk\include\bakkesmod\plugin\bakkesmodplugin.h")) { throw "No BakkesMod SDK in $Sdk" }
$Sdk = (Resolve-Path $Sdk).Path
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$env:PATH = "$(Split-Path $vswhere);$env:PATH" # vcvars64.bat calls vswhere itself
$vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $vs) { throw 'No Visual C++ build tools found' }
$zwischen = Join-Path $wurzel 'target\plugin'
New-Item -ItemType Directory -Force $zwischen | Out-Null
# The switch about the mutex keeps the plugin working with older Visual C++ runtimes on other PCs.
$cl = "cl /nologo /std:c++20 /O2 /MD /EHsc /LD /utf-8 /W4 /WX /D_DISABLE_CONSTEXPR_MUTEX_CONSTRUCTOR /I`"$Sdk\include`" `"$PSScriptRoot\ultimatereplays.cpp`" /Fo`"$zwischen\\`" /Fe`"$zwischen\ultimatereplays.dll`" /link /LIBPATH:`"$Sdk\lib`""
cmd /c "call `"$vs\VC\Auxiliary\Build\vcvars64.bat`" >nul && $cl"
if ($LASTEXITCODE) { throw "The plugin did not build ($LASTEXITCODE)" }
Copy-Item "$zwischen\ultimatereplays.dll" (Join-Path $wurzel 'addon\ultimatereplays.dll') -Force
Write-Host "addon\ultimatereplays.dll built"
