# Tabrizi MVP — بررسی سلامت سرویس‌ها
$ErrorActionPreference = 'Continue'
$root = $PSScriptRoot | Split-Path -Parent
$backend = Join-Path $root 'backend'

Write-Host '=== بررسی MVP طلای تبریزی ===' -ForegroundColor Cyan

function Test-Url($name, $url) {
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 8
    Write-Host "[OK] $name — $($r.StatusCode)" -ForegroundColor Green
    return $true
  } catch {
    Write-Host "[FAIL] $name — $($_.Exception.Message)" -ForegroundColor Red
    return $false
  }
}

$apiOk = Test-Url 'API health' 'http://127.0.0.1:3000/api/v1/health'
$dbOk = Test-Url 'DB health' 'http://127.0.0.1:3000/api/v1/health/db'
$feOk = Test-Url 'Frontend' 'http://127.0.0.1:5173'

if (-not $apiOk) {
  Write-Host ''
  Write-Host 'Backend خاموش است. اجرا:' -ForegroundColor Yellow
  Write-Host "  cd $backend; npm run start:dev"
}

if (-not $dbOk) {
  Write-Host ''
  Write-Host 'PostgreSQL وصل نیست. اجرا:' -ForegroundColor Yellow
  Write-Host "  cd $backend; .\scripts\fix-local-db.ps1"
  Write-Host "  cd $backend; npm run prisma:migrate:deploy"
}

if (-not $feOk) {
  Write-Host ''
  Write-Host 'Frontend خاموش است. اجرا:' -ForegroundColor Yellow
  Write-Host "  cd $(Join-Path $root 'frontend'); npm run dev"
}

if ($apiOk -and $dbOk -and $feOk) {
  Write-Host ''
  Write-Host 'همه سرویس‌ها آماده تست هستند.' -ForegroundColor Green
  Write-Host '  سایت:  http://localhost:5173'
  Write-Host '  ادمین: http://localhost:5173/admin'
}
