"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, Search, Star, X } from "lucide-react";
import { findStocks, unwatchStock, watchStock } from "@/app/actions/stocks";
import type { SymbolMatch } from "@/lib/stocks";
import { cn } from "@/lib/utils";

// Type a company or symbol; matching US stocks appear below. Pick one to follow it.
export function AddStock({ watched }: { watched: string[] }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SymbolMatch[]>([]);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [searching, setSearching] = useState(false);
  const [pending, start] = useTransition();
  const req = useRef(0);
  const router = useRouter();

  useEffect(() => {
    const text = q.trim();
    if (text.length < 1) {
      setResults([]);
      return;
    }
    const id = ++req.current;
    const t = setTimeout(async () => {
      setSearching(true);
      const r = await findStocks(text);
      if (id !== req.current) return;
      setSearching(false);
      if (r.error) setMsg({ text: r.error, bad: true });
      else {
        setMsg(null);
        setResults(r.results ?? []);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  function add(symbol: string) {
    start(async () => {
      const r = await watchStock(symbol);
      setMsg(r?.error ? { text: r.error, bad: true } : { text: r?.message ?? "Added." });
      if (!r?.error) {
        setQ("");
        setResults([]);
        router.refresh();
      }
    });
  }

  return (
    <div className="px-5 py-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Add a stock, e.g. AAPL"
          aria-label="Find a US stock to add"
          autoComplete="off"
          className="input h-10 pl-10 pr-10 text-[14px]"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Clear" className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink">
            <X className="size-4" />
          </button>
        )}
      </div>

      {q.trim() && (
        <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {results.map((r) => {
            const has = watched.includes(r.symbol);
            return (
              <li key={r.symbol} className="flex items-center gap-3 px-3.5 py-2.5">
                <span className="w-16 shrink-0 text-[14px] font-semibold tabular-nums">{r.symbol}</span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{r.name}</span>
                {has ? (
                  <span className="inline-flex items-center gap-1 text-[13px] text-muted"><Check className="size-4" /> Following</span>
                ) : (
                  <button type="button" disabled={pending} onClick={() => add(r.symbol)} className="btn h-8 border border-line px-3 text-[13px] hover:bg-subtle">
                    <Plus className="size-4" /> Add
                  </button>
                )}
              </li>
            );
          })}
          {!results.length && (
            <li className="px-3.5 py-2.5 text-[13px] text-muted">{searching ? "Searching…" : "No US stock found with that name or symbol."}</li>
          )}
        </ul>
      )}

      {msg && <p className={cn("mt-2 text-[13px]", msg.bad ? "text-negative" : "text-positive")}>{msg.text}</p>}
    </div>
  );
}

// Follow / stop following, on a stock's own page.
export function WatchButton({ symbol, watched }: { symbol: string; watched: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function toggle() {
    start(async () => {
      const r = watched ? await unwatchStock(symbol) : await watchStock(symbol);
      setError(r?.error ?? null);
      if (!r?.error) router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        className={watched ? "btn h-10 border border-line text-[14px] hover:bg-subtle" : "btn-primary h-10 text-[14px]"}
      >
        <Star className={cn("size-4", watched && "fill-current")} strokeWidth={1.75} />
        {watched ? "Following" : "Add to watchlist"}
      </button>
      {error && <p className="text-[12px] text-negative">{error}</p>}
    </div>
  );
}

// Small remove button on a watchlist row.
export function RemoveStock({ symbol }: { symbol: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      title={`Remove ${symbol}`}
      aria-label={`Remove ${symbol} from watchlist`}
      disabled={pending}
      onClick={() => start(async () => {
        await unwatchStock(symbol);
        router.refresh();
      })}
      className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
    >
      <X className="size-4" />
    </button>
  );
}
