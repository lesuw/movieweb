$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$local=Join-Path $PSScriptRoot '.local'
$db=Join-Path $local 'pgdata'
[IO.Directory]::CreateDirectory($local) | Out-Null
if (!(Test-Path '.env')) {
  $password=[Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N')
  $secret=[Guid]::NewGuid().ToString('N')+[Guid]::NewGuid().ToString('N')
  [IO.File]::WriteAllLines("$PSScriptRoot/.env",@("DATABASE_URL=postgres://cinemood:$password@127.0.0.1:55438/postgres","JWT_SECRET=$secret","PORT=5178","APP_URL=http://127.0.0.1:5178"))
}
$line=Get-Content .env | Where-Object {$_ -like 'DATABASE_URL=*'} | Select-Object -First 1
$configured=if ($env:DATABASE_URL) { $env:DATABASE_URL } elseif ($line) { $line.Substring(13) }
$settings=if ($env:CINEMOOD_DATABASE_SETTINGS_FILE) { $env:CINEMOOD_DATABASE_SETTINGS_FILE } else { Join-Path $local 'database-settings.json' }
$active=if (Test-Path -LiteralPath $settings) { (Get-Content -Raw -LiteralPath $settings | ConvertFrom-Json).connectionString } else { $configured }
$activeUri=[uri]$active
if ($activeUri.Port -ne 55438 -or $activeUri.Host -ne '127.0.0.1') { return }
$uri=[uri]$configured
$bundled=Join-Path $PSScriptRoot '.local/pg/bin'
$bin = if ($env:PG_BIN) { $env:PG_BIN } elseif (Test-Path (Join-Path $bundled 'initdb.exe')) { $bundled } else { (Get-ChildItem "$env:ProgramFiles/PostgreSQL" -Directory | Sort-Object Name -Descending | Select-Object -First 1).FullName + '/bin' }
if (!(Test-Path "$db/PG_VERSION")) {
  $pwfile=Join-Path $local 'init.pw'
  try {
    [IO.File]::WriteAllText($pwfile,$uri.UserInfo.Split(':')[1])
    & "$bin/initdb.exe" -D $db -U cinemood --pwfile=$pwfile --auth=scram-sha-256 --encoding=UTF8 --locale=C
    if ($LASTEXITCODE) {throw 'initdb failed'}
  } finally {if(Test-Path $pwfile){Remove-Item -LiteralPath $pwfile}}
}
& "$bin/pg_ctl.exe" status -D $db | Out-Null
if ($LASTEXITCODE) {
  & "$bin/pg_ctl.exe" start -D $db -l "$local/postgres.log" -o "-p 55438 -h 127.0.0.1" -w
  if ($LASTEXITCODE) {throw 'PostgreSQL failed to start'}
}