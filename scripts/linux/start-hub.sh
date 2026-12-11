#!/usr/bin/env bash
# Starts sudo.me in production mode (fast). Used by the "sudo-me" auto-start service
# (made by setup-autostart.sh). Safe to run by hand too; stop it with Ctrl + C or stop-hub.sh.
set -u
cd "$(dirname "$0")/../.."
mkdir -p logs
log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" >> logs/hub.log; }

# Wait up to 90 seconds for MySQL/MariaDB (it may still be starting after boot).
for _ in $(seq 90); do
  (exec 3<>/dev/tcp/127.0.0.1/3306) 2>/dev/null && break
  sleep 1
done
(exec 3<>/dev/tcp/127.0.0.1/3306) 2>/dev/null && log "MySQL is ready" || log "MySQL did not answer within 90 seconds - starting the Hub anyway"

if (exec 3<>/dev/tcp/127.0.0.1/3000) 2>/dev/null; then log "sudo.me is already running"; exit 0; fi
if [ ! -f .next/BUILD_ID ]; then
  log "No build found, building first..."
  npm run build >> logs/hub.log 2>&1 || { log "Build failed"; exit 1; }
fi
log "Starting sudo.me"
exec npm run start >> logs/hub.log 2>&1
