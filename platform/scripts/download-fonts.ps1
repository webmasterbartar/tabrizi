# دانلود فونت‌های پروژه به platform/font/
$ErrorActionPreference = 'Stop'
$platformRoot = Split-Path -Parent $PSScriptRoot
$fontDir = Join-Path $platformRoot 'font'
New-Item -ItemType Directory -Force -Path $fontDir | Out-Null

$yekanBase = 'https://cdn.jsdelivr.net/gh/AmirAbbasVafaee/persian-fonts-cdn@main/fonts/yekan-bakh'
$yekanFiles = @(
  'YekanBakhFaNum-Thin',
  'YekanBakhFaNum-Light',
  'YekanBakhFaNum-Regular',
  'YekanBakhFaNum-SemiBold',
  'YekanBakhFaNum-Bold',
  'YekanBakhFaNum-ExtraBold',
  'YekanBakhFaNum-Black',
  'YekanBakhFaNum-ExtraBlack'
)

foreach ($name in $yekanFiles) {
  $out = Join-Path $fontDir "$name.woff2"
  Write-Host "Yekan: $name"
  Invoke-WebRequest -Uri "$yekanBase/$name.woff2" -OutFile $out -UseBasicParsing
}

$cssUrl = 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=block'
$ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
$css = Invoke-WebRequest -Uri $cssUrl -Headers @{ 'User-Agent' = $ua } -UseBasicParsing
if ($css.Content -notmatch 'url\((https://fonts\.gstatic\.com/[^)]+\.woff2)\)') {
  throw 'Material Symbols woff2 URL not found in Google Fonts CSS'
}
$msUrl = $Matches[1]
Write-Host "Material Symbols: $msUrl"
Invoke-WebRequest -Uri $msUrl -OutFile (Join-Path $fontDir 'material-symbols-v39-latin-regular.woff2') -UseBasicParsing

Write-Host "Done. Files in $fontDir"
Get-ChildItem $fontDir -Filter '*.woff2' | ForEach-Object { Write-Host "  $($_.Name) ($([math]::Round($_.Length/1KB, 1)) KB)" }
