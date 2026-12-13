# sudo.me

The owner reads Malay best: reply in plain Malay unless they write in English.

## To do on the next session: finish two settings

Ishak (who maintains this repo with the owner's consent) added two settings in `.env`. They are
off until filled in. At the start of the next session, tell the owner in Malay that two things need
setting up, then do them with him. Both are `.env` lines only: no code change, commit or pull request.
Never show, print or send the other `.env` values (keys and secrets).

1. **Backup copy off the laptop** (`BACKUP_COPY_DIR`). All backups are in `backups/` on this laptop,
   so a lost or broken laptop loses everything. With this set, each daily backup is also copied,
   encrypted with `ENCRYPTION_KEY`, into a folder that syncs to the cloud (newest 14 kept).
   - Ask if Google Drive or OneDrive for desktop is installed and signed in. If not, help him
     install it first (free).
   - Find the synced folder (Google Drive is often `G:/My Drive`; OneDrive is often
     `C:/Users/<name>/OneDrive`), confirm it with him, and create a `sudo.me backups` folder inside.
   - Add `BACKUP_COPY_DIR="<that folder>"` to `.env`, using forward slashes (`/`), not backslashes.
2. **Trust only his Tailscale address** (`TAILSCALE_ADDRESS`). Forms now accept any `*.ts.net` address.
   - Run `tailscale status --self` (or ask him) to get this laptop's name, like
     `nama-laptop.tailxxxx.ts.net`. Confirm it with him.
   - Add `TAILSCALE_ADDRESS="<that address>"` to `.env` (no `https://`).

Then run `scripts\windows\update-hub.cmd` to rebuild and restart, and check:
- He can still sign in and save something through his Tailscale address (phone too).
- Tomorrow, or after the next daily backup, a folder ending in `-auto` appears in the cloud folder,
  with `data.json.enc` inside. If not, the server's console shows "Copying the backup off the
  laptop failed" with the reason.
- Remind him: the copies can only be opened with `ENCRYPTION_KEY`, so he must keep a copy of that
  key somewhere other than this laptop (written down, or in a password manager).

To restore from a copy: copy its folder back into `backups/`, then use Settings → Export & backups.

When both work, tell the owner to let Ishak know, so he removes this section. Don't edit this file
yourself: a local change here can block the next `update-hub` (git pull).

## Database rules

- `data/hub.db` and the `backups` folder are the owner's only copies of their data: keep them.
  Fix forward with a new migration; `prisma migrate reset` and deleting `hub.db` wipe their data.
- Schema changes: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <name>`.
- `name`/`title` columns use `COLLATE NOCASE` (added by hand to the init migration) so duplicates and
  A–Z sorting ignore case as MySQL did. Add it by hand to new `name`/`title` columns too.
- SQLite has no `createMany({ skipDuplicates })`; catch Prisma error `P2002` instead (see `src/lib/finance.ts`).
