"use client";

import { Check, Plus, Receipt } from "lucide-react";
import { useActionState, useCallback, useEffect, useState, useTransition } from "react";
import { deleteBill, payBill, saveBill, setBillActive, undoLastPayment } from "@/app/actions/bills";
import { formatDay, todayISO } from "@/lib/dates";
import { senToInput } from "@/lib/money";
import { FREQ_LABEL, type BillFreq } from "@/lib/schedule";
import type { AccountOption, ActionResult, BillRow, CategoryOption } from "@/lib/types";
import { cn, formatRM } from "@/lib/utils";
import { DueBadge } from "../DueBadge";
import { ConfirmDelete, FormError, Modal } from "../Modal";
import { EmptyState, StatCard, StatStrip } from "../ui";
import { Attachments, FileDrop } from "../Attachments";
import { MoneyInput } from "../MoneyInput";
import { RemindSelect } from "../RemindSelect";
import { useOpenNewFromUrl } from "@/lib/use-open-new";

type Open = { mode: "new" } | { mode: "edit"; bill: BillRow } | { mode: "pay"; bill: BillRow } | null;

// Rough monthly cost of a bill, for the summary at the top.
const PER_MONTH: Record<BillFreq, number> = { WEEKLY: 52 / 12, MONTHLY: 1, QUARTERLY: 1 / 3, YEARLY: 1 / 12 };

export function BillsManager({
  bills,
  accounts,
  categories,
}: {
  bills: BillRow[];
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const [open, setOpen] = useState<Open>(null);
  const close = useCallback(() => setOpen(null), []);
  useOpenNewFromUrl(() => setOpen({ mode: "new" }));
  const active = bills.filter((b) => b.active);
  const paused = bills.filter((b) => !b.active);
  const monthly = active.reduce((s, b) => s + Math.round(b.amount * PER_MONTH[b.frequency]), 0);
  const dueSoon = active.filter((b) => b.nextDueDate <= addDays(7));
  const receipts = active.filter((b) => (b.payments[0]?.files.length ?? 0) > 0).length;

  return (
    <>
      <StatStrip className="@3xl:grid-cols-3">
        <StatCard label="Bills per month" value={formatRM(monthly)} hint={`${active.length} bill${active.length === 1 ? "" : "s"}`} />
        <StatCard label="Due this week" value={String(dueSoon.length)} hint={formatRM(dueSoon.reduce((s, b) => s + b.amount, 0))} />
        <StatCard label="Receipts kept" value={String(receipts)} hint="On your latest payments" />
      </StatStrip>

      <div className="mt-[30px]">
        <div className="mb-1.5 flex items-center justify-between">
          <h2 className="title-section">Your bills</h2>
          <button type="button" onClick={() => setOpen({ mode: "new" })} className="btn-outline h-8 px-2.5 text-[12.5px]">
            <Plus className="size-3.5" /> Add bill
          </button>
        </div>
        {active.length === 0 ? (
          <EmptyState icon={Receipt} title="No bills yet" text="Add rent, phone, internet or anything you pay regularly." />
        ) : (
          <ul>
            <li className="hidden h-9 items-center gap-3 border-b border-line text-[12px] text-faint @3xl:flex">
              <span className="flex-1">Bill</span>
              <span className="w-[130px]">Next due</span>
              <span className="w-[170px]">Last receipt</span>
              <span className="w-[100px] text-right">Amount</span>
              <span className="w-[112px]" />
            </li>
            {active.map((b) => (
              <BillLine key={b.id} bill={b} onEdit={() => setOpen({ mode: "edit", bill: b })} onPay={() => setOpen({ mode: "pay", bill: b })} />
            ))}
          </ul>
        )}
      </div>

      {paused.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-[13px] text-muted hover:text-ink">Paused bills ({paused.length})</summary>
          <ul className="mt-3 opacity-70">
            {paused.map((b) => (
              <BillLine key={b.id} bill={b} onEdit={() => setOpen({ mode: "edit", bill: b })} />
            ))}
          </ul>
        </details>
      )}

      <Modal
        open={open !== null}
        onClose={close}
        title={open?.mode === "new" ? "New bill" : open?.mode === "pay" ? `Pay ${open.bill.name}` : "Edit bill"}
      >
        {open?.mode === "pay" ? (
          <PayForm bill={open.bill} accounts={accounts} onDone={close} />
        ) : open ? (
          <BillForm bill={open.mode === "edit" ? open.bill : undefined} accounts={accounts} categories={categories} onDone={close} />
        ) : null}
      </Modal>
    </>
  );
}

function addDays(n: number) {
  const d = new Date(`${todayISO()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function BillLine({ bill: b, onEdit, onPay }: { bill: BillRow; onEdit: () => void; onPay?: () => void }) {
  const last = b.payments[0];
  // "Paid" until the next due date comes near again; then "Mark paid" is back.
  const paidThisRound = !!last && last.paidDate >= addDays(-31) && b.nextDueDate > addDays(7);
  return (
    <li className="row-line flex-wrap py-2 @3xl:flex-nowrap">
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[14px]">{b.name}</span>
        <span className="block truncate text-[12px] text-faint @3xl:hidden">
          {formatRM(b.amount)} · {FREQ_LABEL[b.frequency]} · next {formatDay(b.nextDueDate)}
        </span>
        <span className="hidden text-[12px] text-faint @3xl:block">{FREQ_LABEL[b.frequency]}{b.accountName ? ` · ${b.accountName}` : ""}</span>
      </button>
      <span className="hidden w-[130px] @3xl:block">{b.active ? <DueBadge date={b.nextDueDate} /> : <span className="text-faint">Paused</span>}</span>
      <span className="hidden w-[170px] min-w-0 @3xl:block">
        {last?.files.length ? <Attachments target="billPayment" id={last.id} files={last.files.slice(0, 1)} canAdd={false} /> : <span className="text-[13px] text-faint">—</span>}
      </span>
      <span className="hidden w-[100px] text-right text-[14px] tabular-nums @3xl:block">{formatRM(b.amount)}</span>
      <span className="flex w-[112px] justify-end">
        {onPay && !paidThisRound && (
          <button type="button" onClick={onPay} className="btn-outline h-[30px] px-2.5 text-[12.5px]">
            <Check className="size-3.5" strokeWidth={2} /> Mark paid
          </button>
        )}
        {onPay && paidThisRound && <span className="rounded-full border border-positive/40 px-2 py-0.5 text-[11.5px] text-positive">Paid</span>}
      </span>
    </li>
  );
}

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

function BillForm({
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

      {bill && bill.payments.length > 0 && (
        <div className="border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[13px] font-medium">Payment history</p>
            <button type="button" disabled={busy} onClick={() => run(() => undoLastPayment(bill.id))} className="text-[13px] text-muted hover:text-ink">
              Undo last payment
            </button>
          </div>
          <ul className="text-[13px]">
            {bill.payments.map((p) => (
              <li key={p.id} className="border-b border-line py-2 last:border-0">
                <div className="flex justify-between text-muted">
                  <span>Paid {formatDay(p.paidDate)}{p.recorded ? "" : " · not recorded as expense"}</span>
                  <span className="tabular-nums">{formatRM(p.amount)}</span>
                </div>
                <Attachments target="billPayment" id={p.id} files={p.files} className="mt-1.5" />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function PayForm({ bill, accounts, onDone }: { bill: BillRow; accounts: AccountOption[]; onDone: () => void }) {
  const [state, action, saving] = useActionState(payBill, undefined);
  const [record, setRecord] = useState(true);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const usableAccounts = accounts.filter((a) => !a.archived);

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
          <input id="paidDate" name="paidDate" type="date" defaultValue={todayISO()} className="input" required />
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
          <select id="accountId" name="accountId" defaultValue={bill.accountId ?? usableAccounts[0]?.id} className="input">
            {usableAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      )}

      <FileDrop />

      <FormError message={state?.error} />
      <button type="submit" disabled={saving} className={cn("btn-primary w-full")}>
        {saving ? "Saving…" : "Save payment"}
      </button>
    </form>
  );
}
