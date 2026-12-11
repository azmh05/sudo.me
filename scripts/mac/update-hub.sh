#!/usr/bin/env bash
# After getting a new update (git pull, or copying files in): stops the Hub, installs packages,
# applies any database changes, rebuilds, and starts it again in the background.
set -u
cd "$(dirname "$0")/../.."
here="scripts/mac"
plist="$HOME/Library/LaunchAgents/me.sudo.hub.plist"
"$here/stop-hub.sh"
echo "Installing packages..."
npm install || exit 1
npx prisma generate || exit 1          # also needed when npm is set to skip install scripts
echo "Updating the database..."
npx prisma migrate deploy || { echo; echo "Database update failed - the Hub was not restarted."; exit 1; }
echo "Moving your data from XAMPP (only the first time)..."
npm run move-from-xampp || { echo; echo "The Hub was not restarted. Read the message above."; exit 1; }
echo "Building... this takes a minute."
if ! npm run build; then
  echo; echo "Build failed - the Hub was not restarted. Send a screenshot of the error above."; exit 1
fi
if [ -f "$plist" ]; then
  launchctl bootstrap "gui/$(id -u)" "$plist"
else
  nohup "$here/start-hub.sh" >/dev/null 2>&1 &
fi
echo "sudo.me restarted. Open https://YOUR-MAC.ts.net or http://localhost:3000"
