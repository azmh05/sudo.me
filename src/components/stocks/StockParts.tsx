import { ExternalLink, KeyRound } from "lucide-react";
import type { Consensus, NewsItem, RatingMonth } from "@/lib/stocks";
import { cn } from "@/lib/utils";

const usdFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const usd = (n: number | null | undefined) => (n == null ? "—" : usdFmt.format(n));
export const plain = (n: number | null | undefined, digits = 2) => (n == null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }));

// Market cap arrives in millions of dollars.
export function bigUsd(millions: number | null | undefined) {
  if (millions == null) return "—";
  const n = millions * 1e6;
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  return `$${(n / 1e6).toFixed(0)}M`;
}

export function Change({ change, pct, className }: { change: number | null; pct: number | null; className?: string }) {
  if (change == null && pct == null) return <span className={cn("text-muted", className)}>—</span>;
  const up = (change ?? pct ?? 0) >= 0;
  const sign = up ? "+" : "−";
  return (
    <span className={cn("tabular-nums", up ? "text-positive" : "text-negative", className)}>
      {change != null && `${sign}${Math.abs(change).toFixed(2)}`}
      {pct != null && (change != null ? ` (${sign}${Math.abs(pct).toFixed(2)}%)` : `${sign}${Math.abs(pct).toFixed(2)}%`)}
    </span>
  );
}

export function Logo({ src, symbol, size = "size-10" }: { src: string | null; symbol: string; size?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className={cn(size, "shrink-0 rounded-xl border border-line bg-white object-contain p-1")} />
  ) : (
    <span className={cn(size, "grid shrink-0 place-items-center rounded-xl bg-subtle text-[13px] font-semibold text-muted")}>{symbol.slice(0, 2)}</span>
  );
}

const RATING_TONE: Record<Consensus, string> = {
  "Strong buy": "bg-positive/15 text-positive",
  Buy: "bg-positive/10 text-positive",
  Hold: "bg-subtle text-muted",
  Sell: "bg-negative/10 text-negative",
  "Strong sell": "bg-negative/15 text-negative",
};

export function RatingChip({ consensus, total }: { consensus: Consensus | null; total?: number }) {
  if (!consensus) return <span className="text-[12px] text-muted">No ratings</span>;
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-medium", RATING_TONE[consensus])}>
      {consensus}
      {total ? <span className="ml-1 font-normal opacity-80">· {total}</span> : null}
    </span>
  );
}

// One month of analyst calls as a single bar, strongest buy on the left.
export function RatingBar({ m }: { m: RatingMonth }) {
  const parts = [
    { n: m.strongBuy, cls: "bg-positive" },
    { n: m.buy, cls: "bg-positive/55" },
    { n: m.hold, cls: "bg-[color-mix(in_oklab,var(--ink)_22%,transparent)]" },
    { n: m.sell, cls: "bg-negative/55" },
    { n: m.strongSell, cls: "bg-negative" },
  ];
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-subtle">
      {parts.map((p, i) => (p.n ? <div key={i} className={p.cls} style={{ width: `${(p.n / m.total) * 100}%` }} /> : null))}
    </div>
  );
}

// Where today's price sits between a low and a high.
export function RangeBar({ low, high, value }: { low: number | null; high: number | null; value: number | null }) {
  if (low == null || high == null || value == null || high <= low) return <p className="text-[13px] text-muted">—</p>;
  const pos = Math.max(0, Math.min(100, ((value - low) / (high - low)) * 100));
  return (
    <div>
      <div className="relative h-1.5 rounded-full bg-subtle">
        <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-accent" style={{ left: `${pos}%` }} />
      </div>
      <div className="mt-1.5 flex justify-between text-[12px] tabular-nums text-muted">
        <span>{usd(low)}</span>
        <span>{usd(high)}</span>
      </div>
    </div>
  );
}

const agoFmt = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
function ago(ms: number) {
  if (!ms) return "";
  const mins = Math.round((Date.now() - ms) / 60000);
  if (mins < 60) return agoFmt.format(-Math.max(1, mins), "minute");
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return agoFmt.format(-hrs, "hour");
  return agoFmt.format(-Math.round(hrs / 24), "day");
}

export function NewsList({ items, empty }: { items: NewsItem[]; empty: string }) {
  if (!items.length) return <p className="px-5 py-6 text-[13px] text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((n) => (
        <li key={n.url}>
          <a href={n.url} target="_blank" rel="noopener noreferrer" className="group flex gap-3 px-5 py-3.5 transition-colors hover:bg-subtle/60">
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium leading-snug group-hover:underline">{n.title}</span>
              {n.summary && <span className="mt-1 line-clamp-2 block text-[13px] text-muted">{n.summary}</span>}
              <span className="mt-1 block text-[12px] text-muted">{[n.source, ago(n.time)].filter(Boolean).join(" · ")}</span>
            </span>
            <ExternalLink className="mt-1 size-3.5 shrink-0 text-muted" strokeWidth={1.75} />
          </a>
        </li>
      ))}
    </ul>
  );
}

// Shown in place of prices when there's no Finnhub key yet.
export function KeySetup({ problem }: { problem?: string }) {
  return (
    <div className="card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-subtle">
          <KeyRound className="size-[18px] text-muted" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold leading-tight tracking-[-0.01em]">{problem ? "Prices can't load" : "Add a free Finnhub key for prices"}</h2>
          <p className="mt-1 text-[14px] text-muted">
            {problem ?? "Prices, analyst ratings and earnings come from Finnhub's free plan. News below works without it."}
          </p>
          {!problem && (
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-[14px]">
              <li>Sign up for free at <a href="https://finnhub.io/register" target="_blank" rel="noopener noreferrer" className="underline">finnhub.io/register</a> (no card needed).</li>
              <li>Copy your API key from the dashboard.</li>
              <li>Add <code className="rounded bg-subtle px-1 py-0.5 text-[13px]">FINNHUB_API_KEY=&quot;your key&quot;</code> to <code className="rounded bg-subtle px-1 py-0.5 text-[13px]">.env</code>, then run the update script.</li>
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}

export function SourceNote() {
  return (
    <p className="mt-8 text-[12px] text-muted">
      US stocks only. Prices, ratings and earnings from Finnhub; news from Finnhub and Bing. For information only, not advice to buy or sell.
    </p>
  );
}
