# Tabrizi Gold — راه‌اندازی توسعه (Windows)
# Usage: .\scripts\setup-dev.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'

function Test-NodeVersion {
  $v = node -v 2>$null
  if (-not $v) {
    Write-Host 'Node.js نصب نیست. winget install OpenJS.NodeJS.LTS' -ForegroundColor Red
    exit 1
  }
  $major = [int]($v -replace 'v(\d+)\..*', '$1')
  $minor = [int]($v -replace 'v\d+\.(\d+).*', '$1')
  $ok = ($major -gt 22) -or ($major -eq 22 -and $minor -ge 12) -or ($major -eq 20 -and $minor -ge 19) -or ($major -ge 24)
  if (-not $ok) {
    Write-Host "Node $v قدیمی است. Prisma 7 نیاز به >=20.19 یا >=22.12 دارد." -ForegroundColor Red
    Write-Host 'دستور: winget install OpenJS.NodeJS.LTS' -ForegroundColor Yellow
    exit 1
  }
  Write-Host "Node: $v" -ForegroundColor Green
}

Write-Host '=== Tabrizi Dev Setup ===' -ForegroundColor Cyan
Test-NodeVersion

if (-not (Test-Path (Join-Path $backend '.env'))) {
  Copy-Item (Join-Path $backend '.env.example') (Join-Path $backend '.env')
  Write-Host 'فایل backend/.env از .env.example ساخته شد — DATABASE_URL را تنظیم کنید.' -ForegroundColor Yellow
}

Push-Location $backend
try {
  Write-Host 'نصب وابستگی‌های backend...'
  npm ci
  npx prisma generate
  Write-Host 'Backend آماده است.' -ForegroundColor Green
} finally {
  Pop-Location
}

Push-Location $frontend
try {
  if (-not (Test-Path 'node_modules')) {
    Write-Host 'نصب وابستگی‌های frontend...'
    npm ci
  }
  Write-Host 'Frontend آماده است.' -ForegroundColor Green
} finally {
  Pop-Location
}

Write-Host ''
Write-Host 'اجرای سرورها:' -ForegroundColor Cyan
Write-Host "  Backend:  cd platform\backend; npm run start:dev"
Write-Host "  Frontend: cd platform\frontend; npm run dev"
Write-Host ''
Write-Host '  React:    http://localhost:5173'
Write-Host '  API:      http://localhost:3000/api/v1'
Write-Host '  Admin:    http://localhost:5173/admin'
