# sudo.me

The owner reads Malay best: reply in plain Malay unless they write in English.

## Database rules

- `data/hub.db` and the `backups` folder are the owner's only copies of their data: keep them.
  Fix forward with a new migration; `prisma migrate reset` and deleting `hub.db` wipe their data.
- Schema changes: edit `prisma/schema.prisma`, then `npx prisma migrate dev --name <name>`.
- `name`/`title` columns use `COLLATE NOCASE` (added by hand to the init migration) so duplicates and
  A–Z sorting ignore case as MySQL did. Add it by hand to new `name`/`title` columns too.
- SQLite has no `createMany({ skipDuplicates })`; catch Prisma error `P2002` instead (see `src/lib/finance.ts`).
