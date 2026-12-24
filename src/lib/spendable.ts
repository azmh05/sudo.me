import { todayISO } from "./dates";
import { addInterval, freqToInterval, type BillFreq } from "./schedule";
import type { AccountKind } from "./types";

// "Can spend" = balance − bills due soon − savings. Safe to use in both server and browser code.

export const BILL_DAYS = 30;

type BillLike = { amount: number; frequency: BillFreq; nextDueDate: string; active: boolean };
type AccountLike = { type: AccountKind; archived: boolean; balance: number };

/** Unpaid bills up to 30 days ahead, overdue ones included. A weekly bill counts once for each week. */
export function billsSoon(bills: BillLike[], today = todayISO()) {
  const until = addInterval(today, "DAY", BILL_DAYS);
  let amount = 0;
  let count = 0;
  for (const b of bills) {
    if (!b.active) continue;
    const [unit, n] = freqToInterval(b.frequency);
    for (let due = b.nextDueDate; due <= until; due = addInterval(due, unit, n)) {
      amount += b.amount;
      count++;
    }
  }
  return { amount, count };
}

export function spendable(accounts: AccountLike[], bills: BillLike[], today = todayISO()) {
  const active = accounts.filter((a) => !a.archived);
  const balance = active.reduce((s, a) => s + a.balance, 0);
  const savings = active.filter((a) => a.type === "SAVINGS").reduce((s, a) => s + a.balance, 0);
  const soon = billsSoon(bills, today);
  return { balance, savings, bills: soon.amount, billCount: soon.count, canSpend: balance - savings - soon.amount };
}
export type Spendable = ReturnType<typeof spendable>;
