"use client";

import Link from "next/link";
import { FileSpreadsheet, X } from "lucide-react";
import type { CategoryOption } from "@/lib/types";
import type { FinancePageData } from "@/lib/finance-page";

// A plain GET form: every filter lives in the address bar, so you can bookmark it.
export function TransactionFilters({ values, months, categories }: { values: FinancePageData["filter"]; months: { key: string; label: string }[]; categories: CategoryOption[] }) {
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  const cats = values.type === "INCOME" || values.type === "EXPENSE" ? categories.filter((c) => c.kind === values.type) : categories;
  const filtered = values.type || values.category || values.q;
  const field = "input h-[32px] !px-2 text-[13px]";

  return (
    <form action="/finance/transactions" autoComplete="off" className="grid grid-cols-2 gap-1.5 widgets:@min-[700px]:grid-cols-4">
      {values.account && <input type="hidden" name="account" value={values.account} />}
      {values.q && <input type="hidden" name="q" value={values.q} />}
      <select name="month" defaultValue={values.month} onChange={submit} className={field} aria-label="Month">
        {months.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
        <option value="all">All time</option>
      </select>
      <select name="type" defaultValue={values.type} onChange={submit} className={field} aria-label="Type">
        <option value="">All types</option>
        <option value="EXPENSE">Expenses</option>
        <option value="INCOME">Income</option>
        <option value="TRANSFER">Transfers</option>
      </select>
      <select name="category" defaultValue={values.category} onChange={submit} className={field} aria-label="Category">
        <option value="">All categories</option>
        {cats.map((c) => <option key={c.id} value={c.id}>{c.name}{c.archived ? " (archived)" : ""}</option>)}
      </select>
      <a href={`/api/export/records?${values.query}`} className="btn h-[32px] bg-fill !px-2 text-[13px]" title="Download what you see as an Excel file">
        <FileSpreadsheet className="size-4" strokeWidth={1.75} /> Excel
      </a>
      {filtered && (
        <Link href={`/finance/transactions?month=${values.month}${values.account ? `&account=${values.account}` : ""}`} className="col-span-full inline-flex items-center gap-1 text-[13px] text-accent">
          <X className="size-3.5" /> Clear {values.q ? `“${values.q}”` : "filters"}
        </Link>
      )}
    </form>
  );
}
