import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { ChartCandlestick } from "lucide-react";
import { AddStock, RemoveStock } from "@/components/stocks/StockControls";
import { Change, KeySetup, NewsList, RatingChip, SourceNote, usd } from "@/components/stocks/StockParts";
import { EmptyState, PageHeader } from "@/components/ui";
import {
  consensusOf,
  getMarketNews,
  getMarketStatus,
  getQuote,
  getRatings,
  getWatchlist,
  hasFinnhubKey,
  MARKET_FUNDS,
  StockError,
} from "@/lib/stocks";

export const metadata = { title: "Stocks" };
export const dynamic = "force-dynamic";

const firstError = (results: PromiseSettledResult<unknown>[]) => {
  const r = results.find((x): x is PromiseRejectedResult => x.status === "rejected");
  return r ? (r.reason instanceof StockError ? r.reason.message : "Prices couldn't load right now. Try again later.") : null;
};

function sessionText(s: Awaited<ReturnType<typeof getMarketStatus>>) {
  if (!s) return null;
  if (s.holiday) return `US market closed today (${s.holiday})`;
  if (s.isOpen) return "US market is open";
  if (s.session === "pre-market") return "US market: before opening";
  if (s.session === "post-market") return "US market: after hours";
  return "US market is closed";
}

export default async function StocksPage() {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const keyed = hasFinnhubKey();
  const [watch, news] = await Promise.all([getWatchlist(), getMarketNews(10)]);

  const fundQuotes = keyed ? await Promise.allSettled(MARKET_FUNDS.map((f) => getQuote(f.symbol))) : [];
  const rows = keyed ? await Promise.allSettled(watch.map((w) => Promise.all([getQuote(w.symbol), getRatings(w.symbol).catch(() => [])]))) : [];
  const status = keyed ? await getMarketStatus() : null;
  const problem = keyed ? firstError(fundQuotes) : null;

  return (
    <>
      <PageHeader title="Stocks" description="US stock prices, what analysts say and the latest market news." />

      {!keyed || problem ? (
        <KeySetup problem={problem ?? undefined} />
      ) : (
        <section aria-label="Market today">
          <div className="mb-3 flex min-h-6 items-center gap-2 text-[13px] text-muted">
            <span className={status?.isOpen ? "size-2 rounded-full bg-positive" : "size-2 rounded-full bg-muted/50"} />
            {sessionText(status) ?? "US market"}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {MARKET_FUNDS.map((f, i) => {
              const r = fundQuotes[i];
              const q = r?.status === "fulfilled" ? r.value : null;
              return (
                <Link key={f.symbol} href={`/stocks/${f.symbol}`} className="card card-hover min-w-0 p-3.5 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-[12px] font-medium text-muted sm:text-[13px]"><span className="sm:hidden">{f.short}</span><span className="hidden sm:inline">{f.label}</span></p>
                    <span className="hidden text-[12px] text-muted sm:inline">{f.symbol}</span>
                  </div>
                  <p className="mt-1.5 text-[17px] font-semibold tracking-tight tabular-nums sm:mt-2 sm:text-[24px]">{usd(q?.price)}</p>
                  <Change change={null} pct={q?.changePct ?? null} className="text-[12px] sm:hidden" />
                  <Change change={q?.change ?? null} pct={q?.changePct ?? null} className="hidden text-[13px] sm:inline" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-4 grid grid-cols-1 items-start gap-4 @4xl:grid-cols-[1.1fr_1fr]">
        <section className="card overflow-hidden" aria-labelledby="watch-h">
          <div className="flex min-h-11 items-center justify-between px-5 pt-5">
            <h2 id="watch-h" className="title-section">Watchlist</h2>
            {watch.length > 0 && <span className="text-[13px] text-muted">{watch.length} {watch.length === 1 ? "stock" : "stocks"}</span>}
          </div>

          {keyed && <AddStock watched={watch.map((w) => w.symbol)} />}

          {watch.length === 0 ? (
            <EmptyState
              icon={ChartCandlestick}
              title="No stocks yet"
              text={keyed ? "Search above for a US company, like Apple or Nvidia, and add it to follow its price and rating." : "Once the Finnhub key is added you can follow US stocks here."}
            />
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {watch.map((w, i) => {
                const r = rows[i];
                const [q, ratings] = r?.status === "fulfilled" ? r.value : [null, []];
                return (
                  <li key={w.symbol} className="flex items-center gap-2 pl-5 pr-3">
                    <Link href={`/stocks/${w.symbol}`} className="flex min-w-0 flex-1 items-center gap-3 py-3.5">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-semibold">{w.symbol}</span>
                        <span className="block truncate text-[13px] text-muted">{w.name}</span>
                      </span>
                      {keyed && !problem && (
                        <>
                          <span className="hidden shrink-0 sm:block">
                            <RatingChip consensus={consensusOf(ratings[0])} />
                          </span>
                          <span className="w-[112px] shrink-0 text-right">
                            <span className="block text-[14px] font-medium tabular-nums">{usd(q?.price)}</span>
                            <Change change={null} pct={q?.changePct ?? null} className="text-[12px]" />
                          </span>
                        </>
                      )}
                    </Link>
                    <RemoveStock symbol={w.symbol} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden" aria-labelledby="news-h">
          <div className="flex min-h-11 items-center px-5 pt-5">
            <h2 id="news-h" className="title-section">Market news</h2>
          </div>
          <div className="mt-2 border-t border-line">
            <NewsList items={news} empty="No news right now. Check the laptop's internet connection, then refresh." />
          </div>
        </section>
      </div>

      <SourceNote />
    </>
  );
}
