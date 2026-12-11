# sudo.me

The owner reads Malay best: reply in plain Malay unless they write in English.

## Moving from XAMPP (one-time, pending until done)

The database moved from MySQL (XAMPP) to SQLite in `data/hub.db` (PR #4). The owner's own
data still has to move once. Read `PINDAH-DARI-XAMPP.md` and guide them with it when they mention
XAMPP, MySQL, updating, `update-hub`, missing data, or a database error.

- **Not moved yet** = `.env` still has an active `DATABASE_URL="mysql://..."` line. **Moved** = that
  line is commented out with "Moved to data/hub.db on <date>".
- The move is `npm run move-from-xampp` (`scripts/move-from-xampp.mjs`), run by `update-hub.cmd`.
  It backs up first, refuses to overwrite a `hub.db` that has an account, and exits 1 without
  changing anything when XAMPP's MySQL is off.
- Treat the XAMPP database and the `backups` folder as the owner's only copies until they confirm all
  data is present: keep them, and leave `data/hub.db` in place. Fix forward with a new migration;
  `prisma migrate reset` and deleting `hub.db` wipe their data.
- `prisma/xampp.prisma` + `scripts/move-from-xampp.mjs` are temporary: remove them (and the
  `move-from-xampp` step in both `update-hub` scripts) only after the owner says the move is done.

## Database rules

- Schema changes: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <name>`.
  `prisma/xampp.prisma` is the frozen old MySQL layout: leave it unchanged.
- `name`/`title` columns use `COLLATE NOCASE` (added by hand to the init migration) so duplicates and
  A–Z sorting ignore case as MySQL did. Add it by hand to new `name`/`title` columns too.
- SQLite has no `createMany({ skipDuplicates })`; catch Prisma error `P2002` instead (see `src/lib/finance.ts`).
