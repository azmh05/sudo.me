"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteCategory, saveCategory, setCategoryArchived } from "@/app/actions/finance";
import type { ActionResult, CatKind, CategoryOption } from "@/lib/types";
import { ConfirmDelete, FormError } from "../Modal";

export function CategoryForm({ category, kind, onDone }: { category?: CategoryOption; kind: CatKind; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveCategory, undefined);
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
      {category && <input type="hidden" name="id" value={category.id} />}
      <input type="hidden" name="kind" value={kind} />
      <div>
        <label htmlFor="name" className="label">{kind === "EXPENSE" ? "Spending" : "Income"} category name</label>
        <input id="name" name="name" autoComplete="off" defaultValue={category?.name} maxLength={60} className="input" required autoFocus />
      </div>
      {category && !category.archived && <p className="text-[12.5px] text-muted">Deleting a category that&apos;s already used archives it instead, so your old records keep their label.</p>}
      <FormError message={state?.error ?? result?.error} />
      <div className="flex items-center gap-2">
        {category && (
          <>
            <ConfirmDelete pending={busy} onConfirm={() => run(() => deleteCategory(category.id))} />
            {category.archived && (
              <button type="button" disabled={busy} onClick={() => run(() => setCategoryArchived(category.id, false))} className="btn-ghost h-10 px-3 text-[14px]">
                Restore
              </button>
            )}
          </>
        )}
        <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-24">
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
