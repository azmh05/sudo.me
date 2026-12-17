import { formatRM, percent } from "@/lib/utils";

// Lightweight charts built from plain HTML, so no chart library is needed.

export function CashflowChart({
  data,
}: {
  data: { key: string; label: string; income: number; expense: number }[];
}) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));
  const empty = data.every((d) => d.income === 0 && d.expense === 0);

  return (
    <div>
      <div className="relative flex h-[150px] items-end gap-3 border-b border-line px-1.5 sm:gap-[22px]">
        {empty && <p className="absolute inset-0 grid place-items-center text-[13px] text-faint">No records in these months yet</p>}
        {data.map((d, i) => (
          <div key={d.key} className="flex h-full flex-1 items-end justify-center gap-1">
            <div
              title={`Income ${formatRM(d.income)}`}
              className="w-full rounded-t-[5px] bg-accent transition-[height] duration-500"
              style={{ height: `${(d.income / max) * 100}%`, minHeight: d.income ? 3 : 0 }}
            />
            <div
              title={`Spending ${formatRM(d.expense)}`}
              className="w-full rounded-t-[5px] bg-sand transition-[height] duration-500"
              style={{ height: `${(d.expense / max) * 100}%`, minHeight: d.expense ? 3 : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3 sm:gap-[22px]">
        {data.map((d) => (
          <span key={d.key} className="flex-1 text-center text-[11.5px] text-faint">{d.label}</span>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[12px] text-muted">
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-accent" />Income</span>
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-sand" />Spending</span>
      </div>
    </div>
  );
}

// Apple-style colours for the spending bars, in order.
const BAR_COLOURS = ["#007aff", "#34c759", "#ff9500", "#af52de", "#ff2d55", "#5ac8fa", "#8e8e93"];

export function CategoryBars({ items, limit = 6 }: { items: { name: string; amount: number }[]; limit?: number }) {
  const total = items.reduce((s, i) => s + i.amount, 0);
  const shown = items.slice(0, limit);
  const rest = items.slice(limit).reduce((s, i) => s + i.amount, 0);
  const rows = rest > 0 ? [...shown, { name: "Everything else", amount: rest }] : shown;

  return (
    <ul>
      {rows.map((i, idx) => (
        <li key={i.name} className="grid h-10 grid-cols-[minmax(0,110px)_1fr_auto] items-center gap-3.5 text-[14px]">
          <span className="truncate">{i.name}</span>
          <div className="h-[7px] overflow-hidden rounded-full bg-sand">
            <div className="h-full rounded-full" style={{ width: `${percent(i.amount, total)}%`, background: BAR_COLOURS[idx % BAR_COLOURS.length] }} />
          </div>
          <span className="whitespace-nowrap text-right tabular-nums text-muted">
            {formatRM(i.amount, { cents: false })} · {percent(i.amount, total)}%
          </span>
        </li>
      ))}
    </ul>
  );
}
