$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if(!(Test-Path frontend/node_modules)){npm.cmd --prefix frontend ci;if($LASTEXITCODE){throw 'Frontend dependencies failed'}}
if(!(Test-Path server/node_modules)){npm.cmd --prefix server ci;if($LASTEXITCODE){throw 'Server dependencies failed'}}
& "$PSScriptRoot/server/local-db.ps1"
Set-Location $PSScriptRoot
npm.cmd --prefix frontend run build
if($LASTEXITCODE){throw 'Frontend build failed'}
Set-Location "$PSScriptRoot/server"
Write-Host 'CineMood: http://127.0.0.1:5178 (Ctrl+C to stop the web server)'
node main.mjs
