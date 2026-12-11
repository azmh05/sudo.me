# Run ONCE (it asks for administrator permission). Makes sudo.me start
# automatically every time you sign in to Windows.
try {
  $ErrorActionPreference = "Stop"
  $runner = Join-Path $PSScriptRoot "autostart.ps1"
  $user = "$env:USERDOMAIN\$env:USERNAME"
  Write-Host ""
  Write-Host "Setting up sudo.me auto-start for $user ..." -ForegroundColor Cyan

  # Allow the Hub's scripts to run without the "publisher could not be verified" prompt.
  Get-ChildItem $PSScriptRoot -File | Unblock-File

  # 1. Scheduled task: at sign-in, start the Hub (runs as you, not as admin).
  # conhost --headless runs it with no window at all (Windows Terminal ignores "hidden" otherwise).
  $action = New-ScheduledTaskAction -Execute "conhost.exe" -Argument "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$runner`""
  $trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
  $trigger.Delay = "PT10S"
  $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
  $principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
  Register-ScheduledTask -TaskName "sudo.me" -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
    -Description "Starts the sudo.me Hub when you sign in" -Force | Out-Null
  Write-Host "[OK] Created the 'sudo.me' startup task" -ForegroundColor Green

  # 2. Remove the old Startup-folder shortcut (the task replaces it).
  $startup = [Environment]::GetFolderPath("Startup")
  Get-ChildItem $startup -Filter "start-hub-hidden*" -ErrorAction SilentlyContinue | Remove-Item -Force
  Write-Host "[OK] Removed the old Startup shortcut" -ForegroundColor Green

  # 3. Start it now.
  Start-ScheduledTask -TaskName "sudo.me"
  Write-Host ""
  Write-Host "All done! sudo.me is starting now (give it ~20 seconds)." -ForegroundColor Green
  Write-Host "From now on it starts by itself every time you sign in to Windows."
} catch {
  Write-Host ""
  Write-Host "Setup failed: $_" -ForegroundColor Red
  Write-Host "Send a screenshot of this window."
}
Write-Host ""
Read-Host "Press Enter to close"
