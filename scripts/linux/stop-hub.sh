#!/usr/bin/env bash
# Stops the running sudo.me server (the auto-start service, or whatever is listening on port 3000).
if systemctl --user is-active --quiet sudo-me 2>/dev/null; then
  systemctl --user stop sudo-me && echo "Stopped the sudo-me service."
fi
pids=$(ss -ltnpH 'sport = :3000' 2>/dev/null | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u)
for p in $pids; do kill "$p" 2>/dev/null && echo "Stopped sudo.me, process $p."; done
exit 0
