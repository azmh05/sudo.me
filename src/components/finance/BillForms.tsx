"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteBill, payBill, saveBill, setBillActive } from "@/app/actions/bills";
import { formatDay, todayISO } from "@/lib/dates";
import { senToInput } from "@/lib/money";
import { FREQ_LABEL } from "@/lib/schedule";
import type { AccountOption, ActionResult, BillRow, CategoryOption } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ConfirmDelete, FormError } from "../Modal";
import { FileDrop } from "../Attachments";
import { MoneyInput } from "../MoneyInput";
import { BeforeBalanceNote } from "./AccountForm";
import { RemindSelect } from "../RemindSelect";

function useRun(onDone: () => void) {
  const [result, setResult] = useState<ActionResult>();
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const r = await fn();
      if (r?.ok) onDone();
      else setResult(r);
    });
  return { result, busy, run };
}

export function BillForm({
  bill,
  accounts,
  categories,
  onDone,
}: {
  bill?: BillRow;
  accounts: AccountOption[];
  categories: CategoryOption[];
  onDone: () => void;
}) {
  const [state, action, saving] = useActionState(saveBill, undefined);
  const { result, busy, run } = useRun(onDone);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  const expenseCats = categories.filter((c) => c.kind === "EXPENSE" && (!c.archived || c.id === bill?.categoryId));
  const usableAccounts = accounts.filter((a) => !a.archived || a.id === bill?.accountId);
  const defaultCat = bill?.categoryId ?? expenseCats.find((c) => c.name === "Bills & Utilities")?.id ?? "";

  return (
    <div className="space-y-5">
      <form action={action} autoComplete="off" className="space-y-4">
        {bill && <input type="hidden" name="id" value={bill.id} />}
        <div>
          <label htmlFor="name" className="label">Bill name</label>
          <input id="name" name="name" autoComplete="off" defaultValue={bill?.name} maxLength={80} placeholder="e.g. Rent, Phone, Internet" className="input" required autoFocus={!bill} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="amount" className="label">Usual amount (RM)</label>
            <MoneyInput id="amount" name="amount" defaultValue={bill ? senToInput(bill.amount) : ""} className="input" required />
          </div>
          <div>
            <label htmlFor="frequency" className="label">Repeats</label>
            <select id="frequency" name="frequency" defaultValue={bill?.frequency ?? "MONTHLY"} className="input">
              {Object.entries(FREQ_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nextDueDate" className="label">Next due date</label>
            <input id="nextDueDate" name="nextDueDate" type="date" defaultValue={bill?.nextDueDate ?? todayISO()} className="input" required />
          </div>
          <RemindSelect value={bill?.remindDays} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="accountId" className="label">Usually paid from</label>
            <select id="accountId" name="accountId" defaultValue={bill?.accountId ?? usableAccounts[0]?.id ?? ""} className="input">
              <option value="">Not set</option>
              {usableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="categoryId" className="label">Spending category</label>
            <select id="categoryId" name="categoryId" defaultValue={defaultCat} className="input">
              <option value="">No category</option>
              {expenseCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="note" className="label">Note (optional)</label>
          <input id="note" name="note" defaultValue={bill?.note ?? ""} maxLength={255} placeholder="e.g. Account no. ends 1234" className="input" />
        </div>

        <FormError message={state?.error ?? result?.error} />

        <div className="flex flex-wrap items-center gap-2">
          {bill && (
            <>
              <ConfirmDelete pending={busy} onConfirm={() => run(() => deleteBill(bill.id))} />
              <button type="button" disabled={busy} onClick={() => run(() => setBillActive(bill.id, !bill.active))} className="btn-ghost h-10 px-3 text-[14px]">
                {bill.active ? "Pause" : "Resume"}
              </button>
            </>
          )}
          <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
            {saving ? "Saving…" : bill ? "Save changes" : "Add bill"}
          </button>
        </div>
      </form>

    </div>
  );
}

export function PayForm({ bill, accounts, onDone }: { bill: BillRow; accounts: AccountOption[]; onDone: () => void }) {
  const [state, action, saving] = useActionState(payBill, undefined);
  const [record, setRecord] = useState(true);
  const [paidDate, setPaidDate] = useState(todayISO());
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const usableAccounts = accounts.filter((a) => !a.archived);
  const [accountId, setAccountId] = useState(bill.accountId ?? usableAccounts[0]?.id);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      <input type="hidden" name="billId" value={bill.id} />
      <p className="rounded-xl bg-subtle px-3.5 py-2.5 text-[13px] text-muted">
        For the payment due <span className="font-medium text-ink">{formatDay(bill.nextDueDate)}</span>. The next due date moves forward automatically.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="amount" className="label">Amount paid (RM)</label>
          <MoneyInput id="amount" name="amount" defaultValue={senToInput(bill.amount)} className="input" required />
        </div>
        <div>
          <label htmlFor="paidDate" className="label">Paid on</label>
          <input id="paidDate" name="paidDate" type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} className="input" required />
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3.5">
        <input type="checkbox" name="record" checked={record} onChange={(e) => setRecord(e.target.checked)} className="mt-0.5 size-4 accent-[var(--accent)]" />
        <span className="text-[14px]">
          Add as an expense in Finance
          <span className="block text-[12px] text-muted">
            {bill.categoryName ? `Recorded under ${bill.categoryName}` : "Recorded without a category"} — updates your balance and budget.
          </span>
        </span>
      </label>

      {record && (
        <div>
          <label htmlFor="accountId" className="label">Paid from</label>
          <select id="accountId" name="accountId" value={accountId} onChange={(e) => setAccountId(Number(e.target.value))} className="input">
            {usableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      )}

      {record && <BeforeBalanceNote account={accounts.find((a) => a.id === accountId)} date={paidDate} />}

      <FileDrop />

      <FormError message={state?.error} />
      <button type="submit" disabled={saving} className={cn("btn-primary w-full")}>
        {saving ? "Saving…" : "Save payment"}
      </button>
    </form>
  );
}
