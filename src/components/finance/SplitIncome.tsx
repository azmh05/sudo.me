"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getIncomeSplit } from "@/app/actions/finance";
import { parseAmount } from "@/lib/money";
import { BILL_DAYS } from "@/lib/spendable";
import type { AccountOption } from "@/lib/types";
import { cn, formatRM } from "@/lib/utils";
import { MoneyInput } from "../MoneyInput";

const ROW = "flex items-center justify-between gap-3";
const HINT = "block text-[12px] font-normal text-muted";

/** Shown while adding income: bills first, then savings, and what's left. The savings part is moved when you save. */
export function SplitIncome({ amount, savings }: { amount: number; savings: AccountOption[] }) {
  const [now, setNow] = useState<Awaited<ReturnType<typeof getIncomeSplit>>>();
  const [save, setSave] = useState("");
  useEffect(() => {
    let live = true;
    getIncomeSplit().then((r) => live && setNow(r), () => {}); // without it, income can still be saved
    return () => {
      live = false;
    };
  }, []);
  if (!now) return null;

  const saved = parseAmount(save) ?? 0;
  const left = amount - now.bills - saved;
  return (
    <div className="rounded-xl border border-line p-3.5 text-[14px]">
      <div className="mb-2.5 font-semibold">Split this income</div>
      <div className="grid gap-2.5 tabular-nums">
        <div className={ROW}>
          <span>Keep for bills<span className={HINT}>{now.billCount ? `${now.billCount} due in the next ${BILL_DAYS} days` : `Nothing due in the next ${BILL_DAYS} days`}</span></span>
          <span className="font-medium">{formatRM(now.bills)}</span>
        </div>
        {savings.length ? (
          <div className={ROW}>
            <span className="min-w-0">
              <label htmlFor="saveAmount">Move to savings</label>
              {savings.length === 1 ? (
                <span className={HINT}>Into {savings[0].name}<input type="hidden" name="saveToId" value={savings[0].id} /></span>
              ) : (
                <select name="saveToId" aria-label="Savings account" className="block max-w-full bg-transparent text-[12px] text-muted">
                  {savings.map((a) => <option key={a.id} value={a.id}>Into {a.name}</option>)}
                </select>
              )}
            </span>
            <MoneyInput id="saveAmount" name="saveAmount" value={save} onValueChange={setSave} className="input !h-9 !w-28 shrink-0 text-right" />
          </div>
        ) : (
          <p className="text-[12.5px] text-muted">To set money aside here, <Link href="/finance/accounts" className="text-accent">add an account</Link> with the type Savings.</p>
        )}
        <div className={cn(ROW, "border-t border-line pt-2.5")}>
          <span className="font-semibold">Left to spend<span className={HINT}>From this income</span></span>
          <span className={cn("text-[17px] font-bold", left > 0 && "text-positive")}>{formatRM(Math.max(0, left))}</span>
        </div>
        <p className="text-[12.5px] text-muted">With the money you already have, you can spend {formatRM(now.canSpend + amount - saved)}.</p>
      </div>
    </div>
  );
}
