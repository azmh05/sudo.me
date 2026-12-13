import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, ExternalLink } from "lucide-react";
import { WatchButton } from "@/components/stocks/StockControls";
import { bigUsd, Change, KeySetup, Logo, NewsList, plain, RangeBar, RatingBar, RatingChip, SourceNote, usd } from "@/components/stocks/StockParts";
import { db } from "@/lib/db";
import {
  cleanSymbol,
  consensusOf,
  getCompanyNews,
  getEarnings,
  getKeyNumbers,
  getNextEarnings,
  getProfile,
  getQuote,
  getRatings,
  hasFinnhubKey,
  MARKET_FUNDS,
  StockError,
  titleCase,
  US_SYMBOL,
} from "@/lib/stocks";

type Props = { params: Promise<{ symbol: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props) {
  return { title: `${cleanSymbol(decodeURIComponent((await params).symbol))} · Stocks` };
}

const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const settled = <T,>(r: PromiseSettledResult<T>, fallback: T) => (r.status === "fulfilled" ? r.value : fallback);

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5 truncate text-[15px] font-medium tabular-nums">{value}</dd>
    </div>
  );
}

export default async function StockPage({ params }: Props) {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const symbol = cleanSymbol(decodeURIComponent((await params).symbol));
  if (!US_SYMBOL.test(symbol)) notFound();

  const watched = await db.stockWatch.findUnique({ where: { symbol } });
  const back = (
    <Link href="/stocks" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-[14px] text-muted hover:text-ink">
      <ArrowLeft className="size-4" /> Stocks
    </Link>
  );

  if (!hasFinnhubKey()) {
    const news = await getCompanyNews(symbol, watched?.name ?? symbol);
    return (
      <>
        {back}
        <h1 className="title-page">{symbol}</h1>
        <div className="mt-6"><KeySetup /></div>
        <section className="card mt-4 overflow-hidden">
          <h2 className="title-section px-5 pt-5">News</h2>
          <div className="mt-3 border-t border-line"><NewsList items={news} empty="No recent news found." /></div>
        </section>
        <SourceNote />
      </>
    );
  }

  const [quoteR, profileR] = await Promise.allSettled([getQuote(symbol), getProfile(symbol)]);
  if (quoteR.status === "rejected") {
    const msg = quoteR.reason instanceof StockError ? quoteR.reason.message : "Prices couldn't load right now. Try again later.";
    return (
      <>
        {back}
        <h1 className="title-page">{symbol}</h1>
        <div className="mt-6"><KeySetup problem={msg} /></div>
      </>
    );
  }
  const quote = quoteR.value;
  const profile = settled(profileR, null);
  const fund = MARKET_FUNDS.find((f) => f.symbol === symbol);
  if (!quote && !profile) notFound();

  const name = profile ? titleCase(profile.name) : (fund?.label ?? watched?.name ?? symbol);
  const [numsR, ratingsR, earningsR, nextR, newsR] = await Promise.allSettled([
    getKeyNumbers(symbol),
    getRatings(symbol),
    getEarnings(symbol),
    getNextEarnings(symbol),
    getCompanyNews(symbol, name),
  ]);
  const nums = settled(numsR, null);
  const ratings = settled(ratingsR, []);
  const earnings = settled(earningsR, []);
  const next = settled(nextR, null);
  const news = settled(newsR, []);
  const latest = ratings[0];
  const consensus = consensusOf(latest);

  return (
    <>
      {back}

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Logo src={profile?.logo ?? null} symbol={symbol} size="size-14" />
          <div className="min-w-0">
            <p className="eyebrow">{[symbol, profile?.exchange?.replace(/\s*\(.*\)$/, "")].filter(Boolean).join(" · ")}</p>
            <h1 className="title-page truncate">{name}</h1>
          </div>
        </div>
        <WatchButton symbol={symbol} watched={Boolean(watched)} />
      </header>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 @4xl:grid-cols-[1.25fr_1fr]">
        <section className="card p-6" aria-label="Price">
          <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums">{usd(quote?.price)}</p>
          <Change change={quote?.change ?? null} pct={quote?.changePct ?? null} className="mt-2 block text-[15px]" />
          <p className="mt-1 text-[12px] text-muted">
            {quote?.time ? `Last price ${new Date(quote.time * 1000).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" })} New York time` : "Price in US dollars"}
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-[13px] font-medium">Today</p>
              <RangeBar low={quote?.low ?? null} high={quote?.high ?? null} value={quote?.price ?? null} />
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium">Past 52 weeks</p>
              <RangeBar low={nums?.low52 ?? null} high={nums?.high52 ?? null} value={quote?.price ?? null} />
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-line pt-5 sm:grid-cols-3">
            <Stat label="Open" value={usd(quote?.open)} />
            <Stat label="Previous close" value={usd(quote?.prevClose)} />
            <Stat label="Market value" value={bigUsd(profile?.marketCapM)} />
            <Stat label="P/E ratio" value={plain(nums?.pe)} />
            <Stat label="Earnings per share" value={nums?.eps == null ? "—" : usd(nums.eps)} />
            <Stat label="Dividend yield" value={nums?.dividendYield == null ? "—" : `${plain(nums.dividendYield)}%`} />
          </dl>

          {(profile?.industry || profile?.website) && (
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-muted">
              {profile?.industry && <span>{profile.industry}</span>}
              {profile?.website && (
                <a href={profile.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-ink">
                  {new URL(profile.website).hostname.replace(/^www\./, "")} <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 gap-4">
          <section className="card p-6" aria-labelledby="rating-h">
            <div className="flex min-h-8 items-center justify-between gap-3">
              <h2 id="rating-h" className="title-section">Analyst rating</h2>
              <RatingChip consensus={consensus} />
            </div>
            {latest ? (
              <>
                <p className="mt-1 text-[13px] text-muted">{latest.total} analysts, {monthFmt.format(new Date(latest.period))}</p>
                <div className="mt-4"><RatingBar m={latest} /></div>
                <dl className="mt-3 grid grid-cols-5 gap-1 text-center">
                  {([["Strong buy", latest.strongBuy], ["Buy", latest.buy], ["Hold", latest.hold], ["Sell", latest.sell], ["Strong sell", latest.strongSell]] as const).map(([l, n]) => (
                    <div key={l}>
                      <dd className="text-[15px] font-medium tabular-nums">{n}</dd>
                      <dt className="text-[11px] leading-tight text-muted">{l}</dt>
                    </div>
                  ))}
                </dl>
                {ratings.length > 1 && (
                  <div className="mt-5 space-y-2 border-t border-line pt-4">
                    {ratings.slice(1, 4).map((m) => (
                      <div key={m.period} className="flex items-center gap-3">
                        <span className="w-[72px] shrink-0 text-[12px] text-muted">{monthFmt.format(new Date(m.period))}</span>
                        <RatingBar m={m} />
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p className="mt-2 text-[13px] text-muted">No analyst ratings for this one{fund ? " (it's an index fund)" : ""}.</p>
            )}
          </section>

          <section className="card p-6" aria-labelledby="earn-h">
            <h2 id="earn-h" className="title-section">Earnings</h2>
            {next && (
              <p className="mt-2 flex items-start gap-2 text-[13px]">
                <CalendarClock className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} />
                <span>
                  Next report {dayFmt.format(new Date(next.date))}
                  {next.hour ? `, ${next.hour}` : ""}
                  {next.epsEstimate != null ? `. Expected ${usd(next.epsEstimate)} a share.` : "."}
                </span>
              </p>
            )}
            {earnings.length ? (
              <table className="mt-3 w-full text-[13px] tabular-nums">
                <thead>
                  <tr className="text-left text-[12px] text-muted">
                    <th className="py-1.5 font-normal">Quarter</th>
                    <th className="py-1.5 text-right font-normal">Expected</th>
                    <th className="py-1.5 text-right font-normal">Actual</th>
                    <th className="py-1.5 text-right font-normal">Beat by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line border-t border-line">
                  {earnings.map((e) => (
                    <tr key={e.label}>
                      <td className="py-2">{e.label}</td>
                      <td className="py-2 text-right">{usd(e.estimate)}</td>
                      <td className="py-2 text-right">{usd(e.actual)}</td>
                      <td className={`py-2 text-right ${e.surprisePct == null ? "text-muted" : e.surprisePct >= 0 ? "text-positive" : "text-negative"}`}>
                        {e.surprisePct == null ? "—" : `${e.surprisePct >= 0 ? "+" : "−"}${Math.abs(e.surprisePct).toFixed(1)}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              !next && <p className="mt-2 text-[13px] text-muted">No earnings figures for this one.</p>
            )}
          </section>
        </div>
      </div>

      <section className="card mt-4 overflow-hidden" aria-labelledby="news-h">
        <h2 id="news-h" className="title-section px-5 pt-5">News about {name}</h2>
        <div className="mt-3 border-t border-line">
          <NewsList items={news} empty="No news from the past two weeks." />
        </div>
      </section>

      <SourceNote />
    </>
  );
}
