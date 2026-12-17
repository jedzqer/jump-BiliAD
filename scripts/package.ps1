$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'extension'
$manifest = Get-Content (Join-Path $source 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Path $dist -Force | Out-Null
$zip = Join-Path $dist "bili-dm-skip-$($manifest.version).zip"
$files = @('manifest.json','settings.js','player.js','detect.js','status.html','status.css','status.js')
$files += $manifest.icons.PSObject.Properties.Value
Add-Type -AssemblyName System.IO.Compression.FileSystem
$temp = Join-Path $dist ([guid]::NewGuid().ToString() + '.zip')
$archive = [IO.Compression.ZipFile]::Open($temp, 'Create')
try {
  foreach ($file in $files) {
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, (Join-Path $source $file), $file) | Out-Null
  }
} finally { $archive.Dispose() }
Move-Item -LiteralPath $temp -Destination $zip -Force
Write-Output $zip
