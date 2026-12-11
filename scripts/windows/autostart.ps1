# Starts sudo.me. Run automatically at Windows sign-in by the "sudo.me" scheduled task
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

if (PortOpen 3000) { Log "sudo.me is already running"; exit 0 }
if (-not (Test-Path (Join-Path $project ".next\BUILD_ID"))) {
  Log "No build found, building first..."
  & cmd.exe /c "npm run build >> logs\hub.log 2>&1"
}
Log "Starting sudo.me"
& cmd.exe /c "npm run start >> logs\hub.log 2>&1"   # keeps running until the Hub is stopped
Log "sudo.me stopped"
exit 0
