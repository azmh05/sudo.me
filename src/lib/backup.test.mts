// Backup then restore must give back exactly the same data and files.
// Runs in a throwaway folder with a throwaway database, never data/hub.db.
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (spec.startsWith(".")) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
});

const repo = path.resolve(import.meta.dirname, "../..");
const tmp = await mkdtemp(path.join(tmpdir(), "hub-backup-test-"));
const dbFile = path.join(tmp, "test.db");

// Create the throwaway database from a copy of the schema that points at it.
await cp(path.join(repo, "prisma"), path.join(tmp, "prisma"), { recursive: true });
const schemaPath = path.join(tmp, "prisma", "schema.prisma");
const schema = (await readFile(schemaPath, "utf8")).replace(/url\s*=\s*"file:[^"]*"/, `url = "file:${dbFile}"`);
assert.ok(schema.includes(`file:${dbFile}`), "test schema must point at the throwaway database");
await writeFile(schemaPath, schema);
execFileSync(path.join(repo, "node_modules/.bin/prisma"), ["migrate", "deploy", "--schema", schemaPath], { stdio: "ignore" });

process.env.HUB_TEST_DB = `file:${dbFile}`;
process.chdir(tmp); // backups/ and storage/ are made in the folder the app runs from
const { rawDb } = await import("./db.ts");
const { TABLES, createBackup, restoreBackup, listBackups } = await import("./backup.ts");

// Safety: stop before anything is deleted unless SQLite really opened the throwaway file.
const opened = (await rawDb.$queryRawUnsafe("PRAGMA database_list")) as { name: string; file: string }[];
assert.equal(opened.find((d) => d.name === "main")?.file, dbFile, "refusing to run: not the throwaway database");

const tables = rawDb as unknown as Record<string, { findMany: (a?: unknown) => Promise<unknown[]> }>;
const KEYED_BY_KEY = new Set(["appSetting", "notificationSent"]); // these use `key`, not `id`
const snapshot = async () => {
  const all: Record<string, unknown[]> = {};
  for (const t of TABLES) all[t] = await tables[t].findMany({ orderBy: KEYED_BY_KEY.has(t) ? { key: "asc" } : { id: "asc" } });
  return all;
};

test("restoring a backup brings back exactly the saved data and files", async (t) => {
  t.after(async () => {
    await rawDb.$disconnect();
    await rm(tmp, { recursive: true, force: true });
  });
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

  // Some linked data across several tables, plus one stored file.
  await rawDb.user.create({ data: { name: "Test", passwordHash: "hash" } });
  const acct = await rawDb.account.create({ data: { name: "Maybank", type: "BANK" } });
  const cat = await rawDb.category.create({ data: { name: "Bills", kind: "EXPENSE" } });
  const tx = await rawDb.transaction.create({ data: { type: "EXPENSE", amount: 12050, date: day("2026-12-01"), accountId: acct.id, categoryId: cat.id } });
  const bill = await rawDb.bill.create({ data: { name: "Electric", amount: 12050, nextDueDate: day("2027-01-01") } });
  await rawDb.billPayment.create({ data: { billId: bill.id, dueDate: day("2026-12-01"), paidDate: day("2026-12-01"), amount: 12050, transactionId: tx.id } });
  await rawDb.journalEntry.create({ data: { date: day("2026-12-01"), content: "encrypted text" } });
  const filesDir = path.join(tmp, "storage", "records");
  await mkdir(filesDir, { recursive: true });
  await writeFile(path.join(filesDir, "a1b2.bin"), "original file");

  const before = await snapshot();
  const name = await createBackup("manual");

  // Change everything after the backup: delete, add, edit, and change the file.
  await rawDb.billPayment.deleteMany();
  await rawDb.bill.update({ where: { id: bill.id }, data: { name: "Changed" } });
  await rawDb.account.create({ data: { name: "Extra", type: "CASH" } });
  await writeFile(path.join(filesDir, "a1b2.bin"), "changed file");
  await writeFile(path.join(filesDir, "new.bin"), "added after backup");

  await restoreBackup(name);

  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(await readdir(filesDir), ["a1b2.bin"]);
  assert.equal(await readFile(path.join(filesDir, "a1b2.bin"), "utf8"), "original file");
  // A safety copy of the pre-restore state was made first.
  assert.ok((await listBackups()).some((b) => b.kind === "before-restore"));
});
