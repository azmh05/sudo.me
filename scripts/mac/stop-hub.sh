#!/usr/bin/env bash
# Stops the running sudo.me server (the auto-start agent, or whatever is listening on port 3000).
# The agent starts again at your next login, or when update-hub.sh finishes.
label="me.sudo.hub"
if launchctl print "gui/$(id -u)/$label" >/dev/null 2>&1; then
  launchctl bootout "gui/$(id -u)/$label" 2>/dev/null && echo "Stopped the sudo.me auto-start agent."
fi
for p in $(lsof -nP -t -iTCP:3000 -sTCP:LISTEN 2>/dev/null); do
  kill "$p" 2>/dev/null && echo "Stopped sudo.me, process $p."
done
exit 0
