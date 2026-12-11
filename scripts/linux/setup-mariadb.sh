#!/usr/bin/env bash
# Run ONCE, after installing MariaDB (see README, "Linux"). Asks for your password (sudo).
#  1. Makes table names ignore upper/lower case, like MySQL on Windows. The Hub's database
#     steps need this: without it "npx prisma migrate deploy" fails on Linux.
#  2. Starts MariaDB now and at every boot.
#  3. Creates the "personal_hub" database and a "hub" login, and puts it in your .env file.
set -eu
project="$(cd "$(dirname "$0")/../.." && pwd)"

if ! command -v mariadb >/dev/null 2>&1; then
  echo "MariaDB isn't installed yet. Install it first:"
  echo "  Ubuntu / Mint / Debian:  sudo apt install mariadb-server"
  echo "  Fedora:                  sudo dnf install mariadb-server"
  echo "  Arch / CachyOS / Manjaro: sudo pacman -S mariadb"
  exit 1
fi

# 1. Setting file (in the folder this Linux's MariaDB reads).
for d in /etc/mysql/mariadb.conf.d /etc/my.cnf.d /etc/mysql/conf.d; do
  [ -d "$d" ] && conf_dir="$d" && break
done
[ -n "${conf_dir:-}" ] || { echo "Could not find the MariaDB settings folder."; exit 1; }
printf '[mysqld]\n# sudo.me: table names ignore upper/lower case, like MySQL on Windows.\nlower_case_table_names = 1\n' \
  | sudo tee "$conf_dir/99-sudo-me.cnf" >/dev/null
echo "[OK] Setting saved in $conf_dir/99-sudo-me.cnf"

# First-time database files (Arch-based systems don't create them on install).
if ! sudo test -d /var/lib/mysql/mysql; then
  sudo mariadb-install-db --user=mysql --basedir=/usr --datadir=/var/lib/mysql >/dev/null
  echo "[OK] Created MariaDB's first-time files"
fi

# 2. Start now and at boot.
sudo systemctl enable mariadb >/dev/null 2>&1 || true
sudo systemctl restart mariadb
if [ "$(sudo mariadb -N -e 'SELECT @@lower_case_table_names')" != "1" ]; then
  echo "[X] MariaDB is still case-sensitive. Its databases were probably made before this setting."
  echo "    Send a screenshot of this window."
  exit 1
fi
echo "[OK] MariaDB is running and starts at boot"

# 3. Database + login.
pw="$(head -c 18 /dev/urandom | od -An -tx1 | tr -d ' \n')"
sudo mariadb <<SQL
CREATE DATABASE IF NOT EXISTS personal_hub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'hub'@'localhost' IDENTIFIED BY '$pw';
ALTER USER 'hub'@'localhost' IDENTIFIED BY '$pw';
GRANT ALL PRIVILEGES ON personal_hub.* TO 'hub'@'localhost';
FLUSH PRIVILEGES;
SQL
url="mysql://hub:$pw@127.0.0.1:3306/personal_hub"
env="$project/.env"
[ -f "$env" ] || cp "$project/.env.example" "$env"
if grep -q '^DATABASE_URL=' "$env"; then
  sed -i "s#^DATABASE_URL=.*#DATABASE_URL=\"$url\"#" "$env"
else
  echo "DATABASE_URL=\"$url\"" >> "$env"
fi
echo "[OK] Created the personal_hub database and saved its login in .env"
echo
echo "Next: fill in AUTH_SECRET and ENCRYPTION_KEY in .env (README step 3), then run"
echo "  npm install && npx prisma generate && npx prisma migrate deploy"
