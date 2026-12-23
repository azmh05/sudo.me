"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteAccount, saveAccount, setAccountArchived } from "@/app/actions/finance";
import { senToInput } from "@/lib/money";
import { ACCOUNT_TYPE_LABEL, type AccountWithBalance, type ActionResult } from "@/lib/types";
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
        <div>
          <label htmlFor="openingBalance" className="label">Opening balance (RM)</label>
          <MoneyInput
            id="openingBalance"
            name="openingBalance"
            allowNegative
            defaultValue={account ? senToInput(account.openingBalance) : ""}
            className="input pr-11"
          />
        </div>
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
