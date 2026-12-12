$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!(Test-Path frontend/node_modules)){npm.cmd --prefix frontend ci;if($LASTEXITCODE){throw 'Frontend dependencies failed'}}
if(!(Test-Path server/node_modules)){npm.cmd --prefix server ci;if($LASTEXITCODE){throw 'Server dependencies failed'}}
& "$PSScriptRoot/server/local-db.ps1"
Set-Location $PSScriptRoot
npm.cmd --prefix frontend run build
if($LASTEXITCODE){throw 'Frontend build failed'}
Set-Location $PSScriptRoot
$env:PORT='5174'
$env:APP_URL='http://127.0.0.1:5173'
Write-Host 'CineMood: site http://127.0.0.1:5173, API http://127.0.0.1:5174 (Ctrl+C to stop)'
node start.mjs
