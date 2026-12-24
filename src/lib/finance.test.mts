// Account balances and "Can spend". Runs on a throwaway database, never data/hub.db.
import { registerHooks } from "node:module";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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
const tmp = await mkdtemp(path.join(tmpdir(), "hub-finance-test-"));
const dbFile = path.join(tmp, "test.db");
await cp(path.join(repo, "prisma"), path.join(tmp, "prisma"), { recursive: true });
const schemaPath = path.join(tmp, "prisma", "schema.prisma");
const schema = (await readFile(schemaPath, "utf8")).replace(/url\s*=\s*"file:[^"]*"/, `url = "file:${dbFile}"`);
assert.ok(schema.includes(`file:${dbFile}`), "test schema must point at the throwaway database");
await writeFile(schemaPath, schema);
execFileSync(path.join(repo, "node_modules/.bin/prisma"), ["migrate", "deploy", "--schema", schemaPath], { stdio: "ignore" });

process.env.HUB_TEST_DB = `file:${dbFile}`;
const { rawDb: db } = await import("./db.ts");
const { getAccountsWithBalances, setAccountBalance } = await import("./finance.ts");
const { billsSoon, spendable } = await import("./spendable.ts");

after(async () => {
  await db.$disconnect();
  await rm(tmp, { recursive: true, force: true });
});

const D = (iso: string) => new Date(`${iso}T00:00:00Z`);
const balanceOf = async (id: number) => (await getAccountsWithBalances()).find((a) => a.id === id)!.balance;

test("setting a balance turns older records into history", async () => {
  const bank = (await db.account.create({ data: { name: "Bank", type: "BANK" } })).id;
  const asb = (await db.account.create({ data: { name: "ASB", type: "SAVINGS" } })).id;
  const add = (type: "INCOME" | "EXPENSE" | "TRANSFER", amount: number, date: string, toAccountId?: number) =>
    db.transaction.create({ data: { type, amount, date: D(date), accountId: bank, toAccountId } });

  await add("EXPENSE", 90000, "2026-12-01");
  assert.equal(await balanceOf(bank), -90000, "without a set balance every record counts, as before");

  // Already recorded on the day the balance is set: part of the typed amount.
  await add("EXPENSE", 1000, "2026-12-24");
  await add("TRANSFER", 2000, "2026-12-24", asb);
  await setAccountBalance(bank, 150000, D("2026-12-24"));
  assert.equal(await balanceOf(bank), 150000);
  assert.equal(await balanceOf(asb), 2000, "other accounts are untouched");

  await add("EXPENSE", 5000, "2026-11-01"); // an old bill typed in later
  await add("TRANSFER", 700, "2026-11-01", asb); // history for the bank, still counts for ASB
  assert.equal(await balanceOf(bank), 150000);
  assert.equal(await balanceOf(asb), 2700);

  await add("INCOME", 250000, "2026-12-24"); // same day, added after
  await add("TRANSFER", 40000, "2026-12-25", asb);
  assert.equal(await balanceOf(bank), 360000);
  assert.equal(await balanceOf(asb), 42700);

  await setAccountBalance(asb, 50000, D("2026-12-25")); // money moved in that day is included
  assert.equal(await balanceOf(asb), 50000);
  await setAccountBalance(bank, 100000, D("2026-12-26")); // can be set again
  assert.equal(await balanceOf(bank), 100000);
});

const bill = (amount: number, nextDueDate: string, frequency: "WEEKLY" | "MONTHLY" | "YEARLY" = "MONTHLY", active = true) => ({ amount, nextDueDate, frequency, active });

test("bills in the next 30 days: overdue and weekly repeats count, later and paused don't", () => {
  const today = "2026-12-24"; // 30 days ahead is 23 January
  assert.deepEqual(billsSoon([bill(60000, "2027-01-01"), bill(100, "2027-01-23"), bill(100, "2027-01-24")], today), { amount: 60100, count: 2 });
  assert.deepEqual(billsSoon([bill(500, "2026-12-24", "WEEKLY")], today), { amount: 2500, count: 5 });
  assert.deepEqual(billsSoon([bill(900, "2026-12-20", "YEARLY"), bill(900, "2026-12-25", "MONTHLY", false)], today), { amount: 900, count: 1 });
});

test("can spend = balance − bills − savings", () => {
  const acc = (type: "BANK" | "SAVINGS", balance: number, archived = false) => ({ type, balance, archived });
  const s = spendable([acc("BANK", 360000), acc("SAVINGS", 40000), acc("BANK", 999, true)], [bill(90000, "2027-01-01")], "2026-12-24");
  assert.deepEqual(s, { balance: 400000, savings: 40000, bills: 90000, billCount: 1, canSpend: 270000 });
});
