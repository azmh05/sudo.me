// Backup then restore must give back exactly the same data and files.
// Runs in a throwaway folder with a throwaway database, never data/hub.db.
import { registerHooks } from "node:module";
import { after, test } from "node:test";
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
process.env.ENCRYPTION_KEY = "ab".repeat(32); // a dummy key, for the off-laptop copy
const copyDir = path.join(tmp, "cloud-drive");
await mkdir(copyDir);
process.env.BACKUP_COPY_DIR = copyDir;
process.chdir(tmp); // backups/ and storage/ are made in the folder the app runs from
const { rawDb } = await import("./db.ts");
const { TABLES, createBackup, restoreBackup, listBackups, maybeAutoBackup } = await import("./backup.ts");

// Safety: stop before anything is deleted unless SQLite really opened the throwaway file.
const opened = (await rawDb.$queryRawUnsafe("PRAGMA database_list")) as { name: string; file: string }[];
assert.equal(opened.find((d) => d.name === "main")?.file, dbFile, "refusing to run: not the throwaway database");

const tables = rawDb as unknown as Record<string, { findMany: (a?: unknown) => Promise<unknown[]> }>;
const KEYED_BY_KEY = new Set(["appSetting", "notificationSent"]); // these use `key`, not `id`
const snapshot = async () => {
  const all: Record<string, unknown[]> = {};
  for (const t of TABLES) all[t] = await tables[t].findMany({ orderBy: KEYED_BY_KEY.has(t) ? { key: "asc" } : t === "gameSave" ? { gameId: "asc" } : { id: "asc" } });
  return all;
};

after(async () => {
  await rawDb.$disconnect();
  await rm(tmp, { recursive: true, force: true });
});

test("restoring a backup brings back exactly the saved data and files", async () => {
  const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

  // Some linked data across several tables, plus one stored file.
  await rawDb.user.create({ data: { name: "Test", passwordHash: "hash" } });
  const acct = await rawDb.account.create({ data: { name: "Maybank", type: "BANK" } });
  const cat = await rawDb.category.create({ data: { name: "Bills", kind: "EXPENSE" } });
  const tx = await rawDb.transaction.create({ data: { type: "EXPENSE", amount: 12050, date: day("2026-12-01"), accountId: acct.id, categoryId: cat.id } });
  const bill = await rawDb.bill.create({ data: { name: "Electric", amount: 12050, nextDueDate: day("2027-01-01") } });
  await rawDb.billPayment.create({ data: { billId: bill.id, dueDate: day("2026-12-01"), paidDate: day("2026-12-01"), amount: 12050, transactionId: tx.id } });
  await rawDb.journalEntry.create({ data: { date: day("2026-12-01"), content: "encrypted text" } });
  // A game bigger than 2 GB (BigInt) with an in-game save (bytes): neither fits in plain JSON.
  const game = await rawDb.game.create({ data: { title: "Game", originalName: "Game.iso", storageName: `${"0".repeat(32)}.bin`, sizeBytes: 3n * 1024n ** 3n } });
  await rawDb.gameSave.create({ data: { gameId: game.id, data: Buffer.from([0, 255, 1, 2]) } });
  const filesDir = path.join(tmp, "storage", "records");
  await mkdir(filesDir, { recursive: true });
  await writeFile(path.join(filesDir, "a1b2.bin"), "original file");

  const before = await snapshot();
  const name = await createBackup("manual");

  // Change everything after the backup: delete, add, edit, and change the file.
  await rawDb.billPayment.deleteMany();
  await rawDb.bill.update({ where: { id: bill.id }, data: { name: "Changed" } });
  await rawDb.account.create({ data: { name: "Extra", type: "CASH" } });
  await rawDb.gameSave.update({ where: { gameId: game.id }, data: { data: Buffer.from("newer save") } });
  await writeFile(path.join(filesDir, "a1b2.bin"), "changed file");
  await writeFile(path.join(filesDir, "new.bin"), "added after backup");

  await restoreBackup(name);

  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(await readdir(filesDir), ["a1b2.bin"]);
  assert.equal(await readFile(path.join(filesDir, "a1b2.bin"), "utf8"), "original file");
  // A safety copy of the pre-restore state was made first.
  assert.ok((await listBackups()).some((b) => b.kind === "before-restore"));
});

test("daily backups are also copied, encrypted, to the off-laptop folder and can be restored from there", async () => {
  await rawDb.account.create({ data: { name: "Secret Savings", type: "BANK" } });
  const before = await snapshot();
  const manual = await createBackup("manual");
  assert.ok(!(await readdir(copyDir)).includes(manual), "only daily (automatic) backups are copied");

  const name = await createBackup("auto");
  // A copy that went missing (cloud folder away, or just set up) is caught up on the next check.
  await rm(path.join(copyDir, name), { recursive: true });
  await maybeAutoBackup();
  const enc = await readFile(path.join(copyDir, name, "data.json.enc"));
  assert.ok(!enc.includes("Secret Savings"), "the copy must be encrypted");
  assert.deepEqual(await readdir(path.join(copyDir, name, "files")), ["a1b2.bin"]);

  // Laptop lost: only the copy is left. Put it back into "backups" and restore it.
  await rawDb.account.deleteMany({ where: { name: "Secret Savings" } });
  await rm(path.join(tmp, "backups", name), { recursive: true });
  await cp(path.join(copyDir, name), path.join(tmp, "backups", name), { recursive: true });
  assert.ok((await listBackups()).some((b) => b.name === name), "the copied-back backup shows in the list");
  await restoreBackup(name);
  assert.deepEqual(await snapshot(), before);
});

test("a missing off-laptop folder doesn't stop the backup, and isn't created", async () => {
  const missing = path.join(tmp, "drive-not-signed-in");
  process.env.BACKUP_COPY_DIR = missing;
  try {
    assert.ok(await createBackup("auto"));
    await assert.rejects(readdir(missing));
  } finally {
    process.env.BACKUP_COPY_DIR = copyDir;
  }
});
