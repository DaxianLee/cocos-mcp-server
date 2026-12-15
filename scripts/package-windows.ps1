$ErrorActionPreference = 'Stop'
$npm = if ($env:OS -eq 'Windows_NT') { 'npm.cmd' } else { 'npm' }
Push-Location (Join-Path $PSScriptRoot '..')
try {
    & $npm ci --include=dev --ignore-scripts --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw 'Could not install build dependencies.' }
    & $npm run package:windows
    if ($LASTEXITCODE -ne 0) { throw 'Could not package the Windows extension.' }
} finally {
    Pop-Location
}
