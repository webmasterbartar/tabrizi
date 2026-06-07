# Reset local postgres password to tabrizi123 (run as Administrator if access denied)

$ErrorActionPreference = 'Stop'
$pgBin = 'C:\Program Files\PostgreSQL\18\bin'
$pgData = 'C:\Program Files\PostgreSQL\18\data'
$pgHba = Join-Path $pgData 'pg_hba.conf'
$password = 'tabrizi123'
$envFile = (Join-Path (Join-Path $PSScriptRoot '..') '.env') | Resolve-Path

if (-not (Test-Path $pgHba)) {
  Write-Host "pg_hba.conf not found: $pgHba"
  exit 1
}

$backup = "$pgHba.bak-tabrizi"
if (-not (Test-Path $backup)) {
  Copy-Item $pgHba $backup -Force
  Write-Host "Backup: $backup"
}

$content = Get-Content $pgHba -Raw
$trust = $content -replace 'scram-sha-256', 'trust'
if ($content -ne $trust) {
  Set-Content -Path $pgHba -Value $trust -NoNewline
  Write-Host 'pg_hba.conf set to trust (temporary)'
}

& "$pgBin\pg_ctl.exe" reload -D $pgData
Start-Sleep -Seconds 2

Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
& "$pgBin\psql.exe" -U postgres -h localhost -d postgres -c "ALTER USER postgres WITH PASSWORD '$password';"
if ($LASTEXITCODE -ne 0) {
  Write-Host 'Password reset failed. Run this script as Administrator.'
  exit 1
}
Write-Host "postgres password set to $password"

$restore = Get-Content $backup -Raw
Set-Content -Path $pgHba -Value $restore -NoNewline
& "$pgBin\pg_ctl.exe" reload -D $pgData
Write-Host 'pg_hba.conf restored'

$env:PGPASSWORD = $password
$dbExists = & "$pgBin\psql.exe" -U postgres -h localhost -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='tabrizi'"
if ($dbExists -ne '1') {
  & "$pgBin\psql.exe" -U postgres -h localhost -d postgres -c 'CREATE DATABASE tabrizi'
  Write-Host 'Created database tabrizi'
}

$envContent = Get-Content $envFile -Raw
$envContent = $envContent -replace 'DATABASE_URL="[^"]*"', "DATABASE_URL=`"postgresql://postgres:$password@localhost:5432/tabrizi?schema=public`""
Set-Content -Path $envFile -Value $envContent -NoNewline
Write-Host '.env updated'
