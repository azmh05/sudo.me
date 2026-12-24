"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteAccount, saveAccount, saveBalance, setAccountArchived } from "@/app/actions/finance";
import { formatDay, todayISO } from "@/lib/dates";
import { ACCOUNT_TYPE_LABEL, type AccountOption, type AccountWithBalance, type ActionResult } from "@/lib/types";
import { formatRM } from "@/lib/utils";
import { ConfirmDelete, FormError } from "../Modal";
import { MoneyInput } from "../MoneyInput";

export function AccountForm({ account, onDone }: { account?: AccountWithBalance; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveAccount, undefined);
  const [result, setResult] = useState<ActionResult>();
  const [busy, start] = useTransition();

  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  const run = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const r = await fn();
      if (r?.ok) onDone();
      else setResult(r);
    });

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      {account && <input type="hidden" name="id" value={account.id} />}
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" autoComplete="off" defaultValue={account?.name} maxLength={60} placeholder="e.g. Maybank Savings" className="input" required autoFocus={!account} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="type" className="label">Type</label>
          <select id="type" name="type" defaultValue={account?.type ?? "BANK"} className="input">
            {Object.entries(ACCOUNT_TYPE_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
        {!account && (
          <div>
            <label htmlFor="openingBalance" className="label">Money in it now (RM)</label>
            <MoneyInput id="openingBalance" name="openingBalance" allowNegative className="input pr-11" />
          </div>
        )}
      </div>
      <div>
        <label htmlFor="note" className="label">Note (optional)</label>
        <input id="note" name="note" defaultValue={account?.note ?? ""} maxLength={255} placeholder="e.g. Main account for allowance" className="input" />
      </div>

      {account && (
        <p className="rounded-xl bg-subtle px-3.5 py-2.5 text-[13px] text-muted">
          Current balance: <span className="font-medium text-ink tabular-nums">{formatRM(account.balance)}</span>
        </p>
      )}

      <FormError message={state?.error ?? result?.error} />

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {account && (
          <>
            <ConfirmDelete pending={busy} onConfirm={() => run(() => deleteAccount(account.id))} />
            <button type="button" disabled={busy} onClick={() => run(() => setAccountArchived(account.id, !account.archived))} className="btn-ghost h-10 px-3 text-[14px]">
              {account.archived ? "Restore" : "Archive"}
            </button>
          </>
        )}
        <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
          {saving ? "Saving…" : account ? "Save changes" : "Add account"}
        </button>
      </div>
    </form>
  );
}

export function SetBalanceForm({ account, onDone }: { account: AccountWithBalance; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveBalance, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      <input type="hidden" name="id" value={account.id} />
      <div>
        <label htmlFor="balance" className="label">Money in {account.name} now</label>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 z-10 flex items-center text-[15px] text-muted">RM</span>
          <MoneyInput id="balance" name="balance" allowNegative autoFocus className="input h-14 pl-12 pr-11 text-[22px] font-semibold" />
        </div>
      </div>
      <div>
        <label htmlFor="date" className="label">As of</label>
        <input id="date" name="date" type="date" defaultValue={todayISO()} max={todayISO()} className="input" required />
      </div>
      <p className="rounded-xl bg-subtle px-3.5 py-3 text-[13px] text-muted">
        <b className="font-semibold text-ink">Older bills and records stay as history</b>
        <br />
        Anything dated before this day no longer changes the balance. What you add from now on does.
      </p>
      <FormError message={state?.error} />
      <div className="flex">
        <button type="submit" disabled={saving} className="btn-primary ml-auto min-w-28">{saving ? "Saving…" : "Set balance"}</button>
      </div>
    </form>
  );
}

/** Shown when a record is dated before its account's balance was set, so it won't move the balance. */
export function BeforeBalanceNote({ account, date }: { account?: AccountOption; date: string }) {
  if (!account?.balanceDate || !date || date >= account.balanceDate) return null;
  return (
    <p className="rounded-xl bg-subtle px-3.5 py-2.5 text-[13px] text-muted">
      This date is before you set the {account.name} balance ({formatDay(account.balanceDate)}), so it&apos;s kept as history and doesn&apos;t change that balance.
    </p>
  );
}
