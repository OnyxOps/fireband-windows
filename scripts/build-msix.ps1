[CmdletBinding()]
param(
    [string]$PackageName = 'OnyxOps.Fireband.LocalTest',
    [string]$Publisher = 'CN=Onyx Operations Group Fireband Local Test',
    [string]$PublisherDisplayName = 'Onyx Operations Group',
    [string]$CertificateThumbprint
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
$sdk = Get-ChildItem -LiteralPath (Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin') -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+\.\d+$' -and (Test-Path (Join-Path $_.FullName 'x64\makeappx.exe')) } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
if (!$sdk) { throw 'Install MakeAppx from the Windows SDK.' }
$makeAppx = Join-Path $sdk.FullName 'x64\makeappx.exe'
$out = Join-Path $root 'out\msix'
$unpacked = Join-Path $out 'win-unpacked'
Push-Location $root
try {
    npm run package:dir -- "--config.directories.output=$out"
    if ($LASTEXITCODE) { throw 'Electron packaging failed.' }
    node scripts/verify-assist-package.cjs (Join-Path $unpacked 'resources')
    if ($LASTEXITCODE) { throw 'Packaged Assist verification failed.' }
} finally { Pop-Location }

$logos = Join-Path $unpacked 'StoreAssets'
New-Item -ItemType Directory -Path $logos -Force | Out-Null
Add-Type -AssemblyName System.Drawing
$mark = [Drawing.Image]::FromFile((Join-Path $root 'assets\branding\fireband-mark.png'))
try {
    foreach ($size in 44, 50, 150) {
        $canvas = [Drawing.Bitmap]::new($size, $size)
        $graphics = [Drawing.Graphics]::FromImage($canvas)
        try {
            $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
            $scale = [math]::Min(($size * 0.8) / $mark.Width, ($size * 0.8) / $mark.Height)
            $width = [int]($scale * $mark.Width)
            $height = [int]($scale * $mark.Height)
            $graphics.DrawImage($mark, [Drawing.Rectangle]::new(([int](($size-$width)/2)), ([int](($size-$height)/2)), $width, $height))
            $canvas.Save((Join-Path $logos "Emblem$size.png"), [Drawing.Imaging.ImageFormat]::Png)
        } finally { $graphics.Dispose(); $canvas.Dispose() }
    }
} finally { $mark.Dispose() }

$manifest = [xml](Get-Content -LiteralPath (Join-Path $PSScriptRoot 'fireband-msix.xml') -Raw)
$manifest.Package.Identity.Name = $PackageName
$manifest.Package.Identity.Publisher = $Publisher
$manifest.Package.Identity.Version = "$version.0"
$manifest.Package.Properties.PublisherDisplayName = $PublisherDisplayName
if ($PackageName -ceq 'OnyxOps.Fireband.LocalTest') {
    $manifest.Package.Properties.DisplayName = 'Fireband (MSIX test)'
    $manifest.Package.Applications.Application.VisualElements.DisplayName = 'Fireband (MSIX test)'
}
$manifest.Save((Join-Path $unpacked 'AppxManifest.xml'))
$mapping = @('[Files]') + @(Get-ChildItem -LiteralPath $unpacked -File -Recurse | ForEach-Object {
    $relative = $_.FullName.Substring($unpacked.Length + 1)
    if ($relative -notmatch '^resources\\(manager|update)\\') { '"{0}" "{1}"' -f $_.FullName, $relative }
})
$mapFile = Join-Path $out 'package.map'
Set-Content -LiteralPath $mapFile -Value $mapping -Encoding Unicode
$package = Join-Path $out "$PackageName-$version-x64.msix"
& $makeAppx pack /o /f $mapFile /p $package
if ($LASTEXITCODE) { throw 'MSIX packaging failed.' }
if ($CertificateThumbprint) {
    $signTool = Join-Path $sdk.FullName 'x64\signtool.exe'
    & $signTool sign /fd SHA256 /sha1 $CertificateThumbprint $package
    if ($LASTEXITCODE) { throw 'MSIX signing failed.' }
}
Get-FileHash -LiteralPath $package
