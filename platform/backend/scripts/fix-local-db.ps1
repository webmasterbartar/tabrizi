# یک‌بار با PowerShell «Run as Administrator» اجرا کنید:
#   cd backend
#   .\scripts\fix-local-db.ps1
#
# کارها: روشن کردن PostgreSQL، تست اتصال، ساخت دیتابیس tabrizi

$ErrorActionPreference = 'Stop'
$pgService = 'postgresql-x64-18'
$password = 'tabrizi123'
$envFile = Join-Path $PSScriptRoot '..' '.env' | Resolve-Path

Write-Host '=== طلای تبریزی — راه‌اندازی PostgreSQL ===' -ForegroundColor Cyan

$svc = Get-Service -Name $pgService -ErrorAction SilentlyContinue
if (-not $svc) {
  Write-Host "سرویس $pgService یافت نشد. PostgreSQL 18 را نصب کنید." -ForegroundColor Red
  exit 1
}

if ($svc.Status -ne 'Running') {
  Write-Host "در حال روشن کردن $pgService ..."
  Start-Service $pgService
  Start-Sleep -Seconds 4
}

if ((Get-Service $pgService).Status -ne 'Running') {
  Write-Host 'سرویس PostgreSQL روشن نشد. از services.msc دستی Start کنید.' -ForegroundColor Red
  exit 1
}

Write-Host 'PostgreSQL در حال اجراست.' -ForegroundColor Green

$pgBin = 'C:\Program Files\PostgreSQL\18\bin'
if (-not (Test-Path $pgBin)) {
  Write-Host "مسیر $pgBin یافت نشد." -ForegroundColor Red
  exit 1
}

$env:PGPASSWORD = $password
& "$pgBin\psql.exe" -U postgres -h localhost -d postgres -c "SELECT 1" 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Host @"

اتصال با پسورد پیش‌فرض tabrizi123 ناموفق بود.
پسورد postgres خود را در backend\.env داخل DATABASE_URL بگذارید، مثلاً:
  DATABASE_URL="postgresql://postgres:پسورد-شما@localhost:5432/tabrizi?schema=public"

"@ -ForegroundColor Yellow
  exit 1
}

& "$pgBin\psql.exe" -U postgres -h localhost -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='tabrizi'" | Out-Null
if ($LASTEXITCODE -eq 0) {
  $exists = & "$pgBin\psql.exe" -U postgres -h localhost -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='tabrizi'"
  if ($exists -ne '1') {
    & "$pgBin\psql.exe" -U postgres -h localhost -d postgres -c 'CREATE DATABASE tabrizi'
    Write-Host 'دیتابیس tabrizi ساخته شد.'
  }
}

$content = Get-Content $envFile -Raw -Encoding UTF8
$content = $content -replace 'DATABASE_URL="[^"]*"', "DATABASE_URL=`"postgresql://postgres:$password@localhost:5432/tabrizi?schema=public`""
Set-Content -Path $envFile -Value $content -Encoding UTF8 -NoNewline
Write-Host ".env به‌روز شد." -ForegroundColor Green

Write-Host @"

حالا در پوشه backend اجرا کنید:
  npm run prisma:migrate
  npm run start:dev

ورود: http://localhost:3000/vorod.html

"@ -ForegroundColor Cyan
