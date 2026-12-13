// Run: npm test (Node's built-in test runner, no extra library).
import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

// The app imports "./dates" without ".ts" (Next.js resolves it); let Node do the same here.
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

const { parseAmount } = await import("./money.ts");
const { addInterval, daysUntil } = await import("./schedule.ts");
const { monthRange, shiftMonth, isoToDate } = await import("./dates.ts");

test("parseAmount turns typed amounts into whole sen", () => {
  assert.equal(parseAmount("12.5"), 1250);
  assert.equal(parseAmount("RM 1,200"), 120000);
  assert.equal(parseAmount("rm0.05"), 5);
  assert.equal(parseAmount("10000000"), 1_000_000_000); // RM 10 million cap is allowed
  assert.equal(parseAmount("10000000.01"), null); // just over the cap
  assert.equal(parseAmount("1.234"), null); // no fractions of a sen
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("abc"), null);
  assert.equal(parseAmount("-30"), null); // negatives only when allowed
  assert.equal(parseAmount("-30", { allowNegative: true }), -3000);
  assert.equal(parseAmount("-RM 2.50", { allowNegative: true }), -250);
});

test("addInterval keeps the bill's usual day through short months", () => {
  assert.equal(addInterval("2026-01-31", "MONTH", 1), "2026-02-28");
  assert.equal(addInterval("2026-02-28", "MONTH", 1, 31), "2026-03-31"); // back to the 31st
  assert.equal(addInterval("2028-01-31", "MONTH", 1, 31), "2028-02-29"); // leap year
  assert.equal(addInterval("2026-11-30", "MONTH", 3, 30), "2027-02-28"); // quarterly over new year
  assert.equal(addInterval("2028-02-29", "YEAR", 1), "2029-02-28");
  assert.equal(addInterval("2026-12-31", "DAY", 1), "2027-01-01");
  assert.equal(addInterval("2026-12-28", "WEEK", 1), "2027-01-04");
  assert.equal(addInterval("2026-03-10", "DAY", -10), "2026-02-28");
});

test("daysUntil counts whole days", () => {
  assert.equal(daysUntil("2026-12-15", "2026-12-14"), 1);
  assert.equal(daysUntil("2026-12-14", "2026-12-14"), 0);
  assert.equal(daysUntil("2026-12-01", "2026-12-14"), -13);
});

test("month ranges and shifts cross the year correctly", () => {
  const dec = monthRange("2026-12");
  assert.equal(dec.start.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(dec.end.toISOString(), "2027-01-01T00:00:00.000Z");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
});

test("isoToDate rejects dates that don't exist", () => {
  assert.equal(isoToDate("2026-02-30"), null);
  assert.equal(isoToDate("26-02-01"), null);
  assert.equal(isoToDate("2026-02-28")?.toISOString(), "2026-02-28T00:00:00.000Z");
});
