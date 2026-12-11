#!/usr/bin/env bash
# Run ONCE. Makes sudo.me start by itself every time the laptop turns on
# (a systemd user service named "sudo-me"). MySQL/MariaDB is set up by setup-mariadb.sh.
set -eu
project="$(cd "$(dirname "$0")/../.." && pwd)"
unit_dir="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
mkdir -p "$unit_dir"
node_dir="$(dirname "$(command -v node)")"

cat > "$unit_dir/sudo-me.service" <<UNIT
[Unit]
Description=sudo.me personal hub
After=network-online.target

[Service]
Type=simple
WorkingDirectory=$project
Environment=PATH=$node_dir:/usr/local/bin:/usr/bin:/bin
ExecStart=$project/scripts/linux/start-hub.sh
Restart=on-failure
RestartSec=10

[Install]
WantedBy=default.target
UNIT

systemctl --user daemon-reload
systemctl --user enable sudo-me >/dev/null
echo "[OK] Created the 'sudo-me' startup service"

# Start at boot, even before you sign in (so phone access works right after turning the laptop on).
if loginctl enable-linger "$USER" 2>/dev/null; then
  echo "[OK] It starts when the laptop turns on, before sign-in"
else
  echo "[!]  It starts when you sign in. To start it at boot instead, run: sudo loginctl enable-linger $USER"
fi

"$project/scripts/linux/stop-hub.sh" >/dev/null
systemctl --user start sudo-me
echo
echo "All done! sudo.me is starting now (give it ~20 seconds)."
echo "Check it with:  systemctl --user status sudo-me    Logs: $project/logs/hub.log"
