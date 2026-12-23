import { categoryLook } from "@/lib/finance-look";
import { formatRM } from "@/lib/utils";

// Lightweight charts built from plain HTML, so no chart library is needed.

export function CashflowChart({
  data,
  height = 150,
}: {
  data: { key: string; label: string; income: number; expense: number }[];
  height?: number;
}) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const empty = data.every((d) => d.income === 0 && d.expense === 0);

  return (
    <div className="mt-3">
      <div className="relative flex items-end gap-3.5" style={{ height }}>
        {empty && <p className="absolute inset-0 grid place-items-center text-[13px] text-muted">No records in these months yet</p>}
        {data.map((d) => (
          <div key={d.key} className="flex h-full flex-1 items-end gap-[3px]" title={`${d.label}: in ${formatRM(d.income)}, out ${formatRM(d.expense)}`}>
            <div className="flex-1 rounded-t bg-accent transition-[height] duration-500" style={{ height: `${(d.income / max) * 100}%`, minHeight: d.income ? 3 : 0 }} />
            <div className="flex-1 rounded-t bg-faint transition-[height] duration-500" style={{ height: `${(d.expense / max) * 100}%`, minHeight: d.expense ? 3 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-3.5">
        {data.map((d) => (
          <span key={d.key} className="flex-1 text-center text-[12px] text-muted">{d.label}</span>
        ))}
      </div>
    </div>
  );
}

export function CategoryBars({ items, limit = 6 }: { items: { name: string; amount: number }[]; limit?: number }) {
  const max = Math.max(1, ...items.map((i) => i.amount));
  const shown = items.slice(0, limit);
  const rest = items.slice(limit).reduce((s, i) => s + i.amount, 0);
  const rows = rest > 0 ? [...shown, { name: "Everything else", amount: rest }] : shown;

  return (
    <ul className="mt-1.5">
      {rows.map((i) => (
        <li key={i.name} className="flex min-h-[38px] items-center gap-3">
          <span className="w-[104px] shrink-0 truncate">{i.name}</span>
          <span className="h-[7px] min-w-0 flex-1 overflow-hidden rounded-full bg-fill">
            <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (i.amount / max) * 100)}%`, background: categoryLook(i.name).color }} />
          </span>
          <span className="shrink-0 whitespace-nowrap text-right text-[13px] tabular-nums text-muted">{formatRM(i.amount)}</span>
        </li>
      ))}
    </ul>
  );
}
