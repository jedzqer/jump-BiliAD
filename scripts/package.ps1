# 打包 extension 目录为可直接加载的 zip：dist/bili-dm-skip-<version>.zip
# 解压后选择其中的 bili-dm-skip-<version> 目录，在 chrome://extensions 里「加载已解压的扩展程序」。
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content (Join-Path $root 'extension\manifest.json') -Raw | ConvertFrom-Json).version
$name = "bili-dm-skip-$version"
$dist = Join-Path $root 'dist'
$stage = Join-Path $dist $name

if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Path $stage -Force | Out-Null
Copy-Item (Join-Path $root 'extension\*') $stage -Force

$zip = Join-Path $dist "$name.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$fs = [IO.File]::Open($zip, 'Create')
$archive = [IO.Compression.ZipArchive]::new($fs, [IO.Compression.ZipArchiveMode]::Create)
try {
  Get-ChildItem $stage -File | ForEach-Object {
    $entry = $archive.CreateEntry("$name/$($_.Name)", [IO.Compression.CompressionLevel]::Optimal)
    $stream = $entry.Open()
    try {
      $bytes = [IO.File]::ReadAllBytes($_.FullName)
      $stream.Write($bytes, 0, $bytes.Length)
    } finally { $stream.Dispose() }
  }
} finally { $archive.Dispose(); $fs.Dispose() }

"已打包：$zip"
"解压后加载目录：$stage"
