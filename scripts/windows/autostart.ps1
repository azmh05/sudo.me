# Starts MySQL and sudo.me. Run automatically at Windows sign-in by the "sudo.me" scheduled task
# (created by setup-autostart.cmd). Safe to run by hand too.
$project = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $project
[Environment]::CurrentDirectory = $project
New-Item -ItemType Directory -Force (Join-Path $project "logs") | Out-Null
$log = Join-Path $project "logs\hub.log"
function Log($msg) { Add-Content -Path $log -Value "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $msg" }

function PortOpen($port) {
  try { $c = New-Object Net.Sockets.TcpClient; $c.Connect("127.0.0.1", $port); $c.Close(); return $true } catch { return $false }
}

# 1. MySQL (XAMPP)
if (-not (PortOpen 3306)) {
  $svc = Get-Service -Name mysql -ErrorAction SilentlyContinue
  if ($svc -and $svc.Status -ne "Running") {
    Log "Starting MySQL service"
    try { Start-Service mysql -ErrorAction Stop } catch { Log "Could not start the MySQL service: $_" }
  }
  if (-not (PortOpen 3306) -and (Test-Path "C:\xampp\mysql\bin\mysqld.exe")) {
    Log "Starting XAMPP MySQL directly"
    Start-Process "C:\xampp\mysql\bin\mysqld.exe" -ArgumentList '--defaults-file="C:\xampp\mysql\bin\my.ini"', "--standalone" -WindowStyle Hidden
  }
  for ($i = 0; $i -lt 90 -and -not (PortOpen 3306); $i++) { Start-Sleep -Seconds 1 }
  if (PortOpen 3306) { Log "MySQL is ready" } else { Log "MySQL did not start within 90 seconds - starting the Hub anyway" }
}

# 2. sudo.me
if (PortOpen 3000) { Log "sudo.me is already running"; exit 0 }
if (-not (Test-Path (Join-Path $project ".next\BUILD_ID"))) {
  Log "No build found, building first..."
  & cmd.exe /c "npm run build >> logs\hub.log 2>&1"
}
Log "Starting sudo.me"
& cmd.exe /c "npm run start >> logs\hub.log 2>&1"   # keeps running until the Hub is stopped
Log "sudo.me stopped"
exit 0
