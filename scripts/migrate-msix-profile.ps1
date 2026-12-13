[CmdletBinding()]
param([string]$PackageName = 'OnyxOps.Fireband.LocalTest')

$ErrorActionPreference = 'Stop'
$packages = @(Get-AppxPackage -Name $PackageName | Where-Object Name -CEQ $PackageName)
if ($packages.Count -ne 1) { throw 'Install the intended Fireband MSIX for this Windows account first.' }
$source = Join-Path $env:APPDATA 'Fireband'
if (!(Test-Path -LiteralPath $source -PathType Container)) { throw 'No existing Fireband profile was found.' }
$localState = Join-Path $env:LOCALAPPDATA ("Packages\{0}\LocalState" -f $packages[0].PackageFamilyName)
$destination = Join-Path $localState 'Fireband'
if (Test-Path -LiteralPath $destination) {
    throw 'The MSIX profile already exists. This migration only imports into a new package profile.'
}
if (Get-Process -Name 'Palisade','Palisade-Assist' -ErrorAction SilentlyContinue) {
    throw 'Quit Fireband from the system tray and wait for Assist to stop before copying its profile.'
}
# Chromium must be closed so databases, cookies and their keys are copied together.
if ((Get-Item -LiteralPath $source -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'The existing Fireband profile is a reparse point.'
}
if (Get-ChildItem -LiteralPath $source -Recurse -Force -Attributes ReparsePoint | Select-Object -First 1) {
    throw 'The existing Fireband profile contains reparse points.'
}
New-Item -ItemType Directory -Path $localState -Force | Out-Null
$staged = Join-Path $localState ('Fireband-import-' + [guid]::NewGuid())
robocopy.exe $source $staged /E /COPY:DAT /DCOPY:DA /XJ /R:0 /W:0 /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8 -or (Get-Process -Name 'Palisade','Palisade-Assist' -ErrorAction SilentlyContinue)) {
    throw "The profile import did not complete. The original profile is intact. Partial copy: $staged"
}
[IO.Directory]::Move($staged, $destination)
Write-Output 'Fireband profile imported. Open Fireband from the MSIX Start menu entry.'
