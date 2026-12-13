# sudo.me

The owner reads Malay best: reply in plain Malay unless they write in English.

## Questions for the owner (ask once, at the start of the next session)

Ishak (who maintains this repo with the owner's consent) needs two answers. Ask them in Malay,
then tell the owner to send the answers to Ishak. Do not make these changes yourself.

1. **Backup copy off the laptop.** Every backup is in `backups/` on the same laptop as the app, so a
   lost, stolen or broken laptop loses everything. Does the owner have a Google Drive or OneDrive
   folder that syncs by itself, and should each daily backup be copied there (encrypted with his key)?
2. **Tailscale address.** `next.config.ts` trusts every `*.ts.net` address for forms. What is his
   laptop's exact Tailscale address (like `nama-laptop.tailxxxx.ts.net`), so only that one is trusted?

Remove this section once both are answered.

## Database rules

- `data/hub.db` and the `backups` folder are the owner's only copies of their data: keep them.
  Fix forward with a new migration; `prisma migrate reset` and deleting `hub.db` wipe their data.
- Schema changes: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <name>`.
- `name`/`title` columns use `COLLATE NOCASE` (added by hand to the init migration) so duplicates and
  A–Z sorting ignore case as MySQL did. Add it by hand to new `name`/`title` columns too.
- SQLite has no `createMany({ skipDuplicates })`; catch Prisma error `P2002` instead (see `src/lib/finance.ts`).
