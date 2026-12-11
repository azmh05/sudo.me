@echo off
rem After copying in a new update: stops the Hub, rebuilds it, and starts it again in the background.
rem It also installs new packages and applies any database changes.
cd /d "%~dp0..\.."
call "%~dp0stop-hub.cmd"
echo Installing packages...
call npm install
call npx prisma generate
echo Updating the database...
call npx prisma migrate deploy
if errorlevel 1 (
  echo.
  echo Database update failed - the Hub was not restarted. Send a screenshot of the error above.
  pause
  exit /b 1
)
echo Moving your data from XAMPP (only the first time)...
call npm run move-from-xampp
if errorlevel 1 (
  echo.
  echo The Hub was not restarted. Read the message above, or send a screenshot of it.
  pause
  exit /b 1
)
echo Building... this takes a minute.
call npm run build
if errorlevel 1 (
  echo.
  echo Build failed - the Hub was not restarted. Send a screenshot of the error above.
  pause
  exit /b 1
)
schtasks /query /tn "sudo.me" >nul 2>&1 && (schtasks /run /tn "sudo.me" >nul) || wscript "%~dp0start-hub-hidden.vbs"
echo sudo.me restarted. Open https://YOUR-LAPTOP.ts.net or http://localhost:3000
pause
