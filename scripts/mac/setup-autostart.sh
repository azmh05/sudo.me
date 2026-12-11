#!/usr/bin/env bash
# Run ONCE. Makes sudo.me start by itself every time you log in to this Mac
# (a launch agent named "me.sudo.hub"). No administrator password needed.
set -eu
project="$(cd "$(dirname "$0")/../.." && pwd)"
label="me.sudo.hub"
plist="$HOME/Library/LaunchAgents/$label.plist"
node_dir="$(dirname "$(command -v node)")"
mkdir -p "$HOME/Library/LaunchAgents" "$project/logs"

cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key>
  <array><string>$project/scripts/mac/start-hub.sh</string></array>
  <key>WorkingDirectory</key><string>$project</string>
  <key>EnvironmentVariables</key>
  <dict><key>PATH</key><string>$node_dir:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>ThrottleInterval</key><integer>10</integer>
  <key>StandardOutPath</key><string>$project/logs/launchd.log</string>
  <key>StandardErrorPath</key><string>$project/logs/launchd.log</string>
</dict>
</plist>
PLIST
plutil -lint "$plist" >/dev/null
echo "[OK] Created the auto-start agent ($plist)"

"$project/scripts/mac/stop-hub.sh" >/dev/null
launchctl bootstrap "gui/$(id -u)" "$plist"
echo
echo "All done! sudo.me is starting now (give it ~20 seconds)."
echo "From now on it starts by itself every time you log in."
echo "Check it with:  launchctl print gui/$(id -u)/$label | grep state    Logs: $project/logs/hub.log"
