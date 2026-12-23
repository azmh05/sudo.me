"use client";

import { useActionState, useEffect, useState } from "react";
import { saveBudgets } from "@/app/actions/finance";
import { parseAmount, senToInput } from "@/lib/money";
import type { CategoryWithBudget } from "@/lib/types";
import { formatRM } from "@/lib/utils";
import { FormError } from "../Modal";
import { MoneyInput } from "../MoneyInput";

// One monthly limit per expense category. The same limits repeat every month.
export function BudgetForm({ rows, onDone }: { rows: CategoryWithBudget[]; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveBudgets, undefined);
  const [draft, setDraft] = useState<Record<number, string>>(() =>
    Object.fromEntries(rows.map((r) => [r.id, r.monthlyBudget ? senToInput(r.monthlyBudget) : ""])),
  );

  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  const limitOf = (id: number) => parseAmount(draft[id] ?? "") ?? 0;
  const totalLimit = rows.reduce((s, r) => s + limitOf(r.id), 0);

  return (
    <form action={action} autoComplete="off">
      <p className="mb-3 text-[13px] text-muted">The same limits repeat every month. Leave a box empty for categories you don&apos;t want to limit.</p>
      <div className="divide-y divide-line rounded-xl border border-line">
        {rows.map((r) => (
          <label key={r.id} className="flex items-center gap-3 px-3.5 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium">{r.name}{r.archived ? <span className="text-muted"> (archived)</span> : null}</span>
              <span className="block text-[12px] tabular-nums text-muted">Spent {formatRM(r.used)}</span>
            </span>
            <span className="relative w-32 shrink-0">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[13px] text-muted">RM</span>
              <MoneyInput
                name={`budget_${r.id}`}
                value={draft[r.id] ?? ""}
                onValueChange={(v) => setDraft((d) => ({ ...d, [r.id]: v }))}
                placeholder="—"
                aria-label={`Monthly budget for ${r.name}`}
                className="input h-9 pl-10 text-right text-[14px] tabular-nums"
              />
            </span>
          </label>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <span className="text-[13px] text-muted">
          Total <b className="font-semibold tabular-nums text-ink">{formatRM(totalLimit)}</b> a month
        </span>
        <button type="submit" disabled={saving} className="btn-primary ml-auto min-w-28">
          {saving ? "Saving…" : "Save budget"}
        </button>
      </div>
      <div className="mt-2"><FormError message={state?.error} /></div>
    </form>
  );
}
