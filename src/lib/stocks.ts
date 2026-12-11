// Stocks: US prices, analyst ratings and news.
// Prices, company details, ratings and earnings come from Finnhub's free plan (needs FINNHUB_API_KEY).
// News comes from Finnhub (company news) and Bing News (no key), so news works even without a key.
// Answers are kept for a while (see the `fresh` numbers) to stay well inside the free limit of 60 requests a minute.
import { db } from "./db";

export const hasFinnhubKey = () => Boolean(process.env.FINNHUB_API_KEY?.trim());

// US tickers only: up to 5 letters, plus a share class such as BRK.B. Foreign suffixes like ".SW" or ".KL" are refused.
export const US_SYMBOL = /^[A-Z]{1,5}(?:[.-][A-Z])?$/;
export const cleanSymbol = (s: unknown) => String(s ?? "").trim().toUpperCase();

export class StockError extends Error {}

const MIN = 60;
const HOUR = 60 * MIN;

async function finnhub<T>(path: string, params: Record<string, string>, fresh: number): Promise<T> {
  const key = process.env.FINNHUB_API_KEY?.trim();
  if (!key) throw new StockError("Add a free Finnhub key to see prices. See README.md, section \"Stocks: Finnhub API key\".");
  const url = `https://finnhub.io/api/v1${path}?${new URLSearchParams(params)}`;
  let res: Response;
  try {
    // The key goes in a header so it never appears in a web address or log.
    // Finnhub sometimes doesn't answer at all; give up after 10 seconds instead of waiting forever.
    res = await fetch(url, { headers: { "X-Finnhub-Token": key }, next: { revalidate: fresh }, signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") throw new StockError("Finnhub isn't answering right now. Try again in a minute.");
    throw new StockError("Can't reach Finnhub. Check the laptop's internet connection.");
  }
  if (res.status === 401 || res.status === 403) throw new StockError("Finnhub didn't accept the key. Check FINNHUB_API_KEY in your .env file.");
  if (res.status === 429) throw new StockError("Too many requests to Finnhub in one minute. Wait a minute and refresh.");
  if (!res.ok) throw new StockError("Finnhub isn't answering right now. Try again later.");
  return (await res.json()) as T;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

// ---- Prices ----

export type Quote = { price: number; change: number | null; changePct: number | null; open: number | null; high: number | null; low: number | null; prevClose: number | null; time: number | null };

export async function getQuote(symbol: string): Promise<Quote | null> {
  const q = await finnhub<Record<string, unknown>>("/quote", { symbol }, MIN);
  const price = num(q.c);
  if (!price) return null; // Finnhub answers 0 for symbols it doesn't know
  return { price, change: num(q.d), changePct: num(q.dp), open: num(q.o), high: num(q.h), low: num(q.l), prevClose: num(q.pc), time: num(q.t) };
}

export type MarketStatus = { isOpen: boolean; session: string | null; holiday: string | null };

export async function getMarketStatus(): Promise<MarketStatus | null> {
  const s = await finnhub<Record<string, unknown>>("/stock/market-status", { exchange: "US" }, 5 * MIN).catch(() => null);
  if (!s) return null;
  return { isOpen: s.isOpen === true, session: typeof s.session === "string" ? s.session : null, holiday: typeof s.holiday === "string" ? s.holiday : null };
}

// Index funds that follow the big US indexes (the indexes themselves aren't on the free plan).
export const MARKET_FUNDS = [
  { symbol: "SPY", label: "S&P 500", short: "S&P 500" },
  { symbol: "QQQ", label: "Nasdaq 100", short: "Nasdaq" },
  { symbol: "DIA", label: "Dow Jones", short: "Dow" },
] as const;

// ---- Company ----

export type Profile = { name: string; ticker: string; exchange: string | null; industry: string | null; logo: string | null; website: string | null; marketCapM: number | null; currency: string | null; ipo: string | null };

const httpUrl = (v: unknown) => (typeof v === "string" && /^https?:\/\//i.test(v) ? v : null);

export async function getProfile(symbol: string): Promise<Profile | null> {
  const p = await finnhub<Record<string, unknown>>("/stock/profile2", { symbol }, 24 * HOUR);
  if (!p || typeof p.name !== "string" || !p.name) return null;
  return {
    name: p.name,
    ticker: typeof p.ticker === "string" ? p.ticker : symbol,
    exchange: typeof p.exchange === "string" ? p.exchange : null,
    industry: typeof p.finnhubIndustry === "string" && p.finnhubIndustry ? p.finnhubIndustry : null,
    logo: httpUrl(p.logo),
    website: httpUrl(p.weburl),
    marketCapM: num(p.marketCapitalization),
    currency: typeof p.currency === "string" ? p.currency : null,
    ipo: typeof p.ipo === "string" && p.ipo ? p.ipo : null,
  };
}

export type KeyNumbers = { high52: number | null; low52: number | null; pe: number | null; eps: number | null; dividendYield: number | null; beta: number | null };

export async function getKeyNumbers(symbol: string): Promise<KeyNumbers> {
  const r = await finnhub<{ metric?: Record<string, unknown> }>("/stock/metric", { symbol, metric: "all" }, 6 * HOUR);
  const m = r.metric ?? {};
  const first = (...keys: string[]) => keys.map((k) => num(m[k])).find((v) => v != null) ?? null;
  return {
    high52: first("52WeekHigh"),
    low52: first("52WeekLow"),
    pe: first("peTTM", "peBasicExclExtraTTM", "peNormalizedAnnual"),
    eps: first("epsTTM", "epsBasicExclExtraItemsTTM", "epsNormalizedAnnual"),
    dividendYield: first("currentDividendYieldTTM", "dividendYieldIndicatedAnnual"),
    beta: first("beta"),
  };
}

// ---- Analyst ratings ----

export type RatingMonth = { period: string; strongBuy: number; buy: number; hold: number; sell: number; strongSell: number; total: number };
export type Consensus = "Strong buy" | "Buy" | "Hold" | "Sell" | "Strong sell";

export async function getRatings(symbol: string): Promise<RatingMonth[]> {
  const rows = await finnhub<Record<string, unknown>[]>("/stock/recommendation", { symbol }, 6 * HOUR);
  return (Array.isArray(rows) ? rows : [])
    .map((r) => {
      const n = (k: string) => Math.max(0, Math.round(num(r[k]) ?? 0));
      const m = { period: String(r.period ?? ""), strongBuy: n("strongBuy"), buy: n("buy"), hold: n("hold"), sell: n("sell"), strongSell: n("strongSell"), total: 0 };
      m.total = m.strongBuy + m.buy + m.hold + m.sell + m.strongSell;
      return m;
    })
    .filter((m) => m.period && m.total > 0)
    .sort((a, b) => b.period.localeCompare(a.period));
}

// Average of the analysts' calls, from 5 (strong buy) to 1 (strong sell).
export function consensusOf(m: RatingMonth | undefined): Consensus | null {
  if (!m?.total) return null;
  const score = (5 * m.strongBuy + 4 * m.buy + 3 * m.hold + 2 * m.sell + m.strongSell) / m.total;
  return score >= 4.5 ? "Strong buy" : score >= 3.5 ? "Buy" : score >= 2.5 ? "Hold" : score >= 1.5 ? "Sell" : "Strong sell";
}

// ---- Earnings ----

export type EarningsResult = { label: string; actual: number | null; estimate: number | null; surprisePct: number | null };
export type NextEarnings = { date: string; hour: string | null; epsEstimate: number | null };

export async function getEarnings(symbol: string): Promise<EarningsResult[]> {
  const rows = await finnhub<Record<string, unknown>[]>("/stock/earnings", { symbol, limit: "4" }, 6 * HOUR);
  return (Array.isArray(rows) ? rows : []).slice(0, 4).map((r) => ({
    label: r.quarter && r.year ? `Q${r.quarter} ${r.year}` : String(r.period ?? ""),
    actual: num(r.actual),
    estimate: num(r.estimate),
    surprisePct: num(r.surprisePercent),
  }));
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export async function getNextEarnings(symbol: string): Promise<NextEarnings | null> {
  const from = new Date();
  const to = new Date(from.getTime() + 120 * 24 * HOUR * 1000);
  const r = await finnhub<{ earningsCalendar?: Record<string, unknown>[] }>("/calendar/earnings", { symbol, from: isoDay(from), to: isoDay(to) }, 6 * HOUR);
  const next = (r.earningsCalendar ?? [])
    .filter((e) => typeof e.date === "string")
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
  if (!next) return null;
  const hour = next.hour === "bmo" ? "before the market opens" : next.hour === "amc" ? "after the market closes" : null;
  return { date: String(next.date), hour, epsEstimate: num(next.epsEstimate) };
}

// ---- Symbol search ----

export type SymbolMatch = { symbol: string; name: string };

export async function searchSymbols(query: string): Promise<SymbolMatch[]> {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 50);
  if (!q) return [];
  const r = await finnhub<{ result?: Record<string, unknown>[] }>("/search", { q, exchange: "US" }, 24 * HOUR);
  const seen = new Set<string>();
  return (r.result ?? [])
    .map((x) => ({ symbol: cleanSymbol(x.symbol), name: String(x.description ?? "").trim(), type: String(x.type ?? "") }))
    .filter((x) => US_SYMBOL.test(x.symbol) && /common stock|etp|adr|reit/i.test(x.type) && !seen.has(x.symbol) && seen.add(x.symbol))
    .slice(0, 8)
    .map(({ symbol, name }) => ({ symbol, name: titleCase(name) || symbol }));
}

// "APPLE INC" -> "Apple Inc"
export function titleCase(s: string) {
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
}

// ---- News ----

export type NewsItem = { title: string; url: string; source: string; time: number; summary: string | null };

function decode(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim();
}

// Bing wraps each link in its own click-counter; use the real article address inside it.
function unwrapBing(link: string): string | null {
  try {
    const u = new URL(link);
    const inner = u.hostname.endsWith("bing.com") ? u.searchParams.get("url") : link;
    return inner && /^https?:\/\//i.test(inner) ? inner : null;
  } catch {
    return null;
  }
}

async function bingNews(query: string): Promise<NewsItem[]> {
  const url = `https://www.bing.com/news/search?${new URLSearchParams({ q: query, format: "rss", setlang: "en-US" })}`;
  const xml = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (sudo.me personal hub)" }, next: { revalidate: 30 * MIN }, signal: AbortSignal.timeout(10_000) })
    .then((r) => (r.ok ? r.text() : ""))
    .catch(() => "");
  const tag = (item: string, name: string) => decode(item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? "");
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map(([, item]) => {
      const link = unwrapBing(tag(item, "link"));
      const time = Date.parse(tag(item, "pubDate"));
      return link
        ? { title: tag(item, "title").slice(0, 300), url: link, source: tag(item, "News:Source").slice(0, 80) || new URL(link).hostname, time: Number.isFinite(time) ? time : 0, summary: tag(item, "description").slice(0, 400) || null }
        : null;
    })
    .filter((n): n is NewsItem => Boolean(n?.title));
}

async function finnhubNews(path: string, params: Record<string, string>): Promise<NewsItem[]> {
  if (!hasFinnhubKey()) return [];
  const rows = await finnhub<Record<string, unknown>[]>(path, params, 30 * MIN).catch(() => []);
  return (Array.isArray(rows) ? rows : [])
    .map((r) => ({
      title: decode(String(r.headline ?? "")).slice(0, 300),
      url: httpUrl(r.url) ?? "",
      source: decode(String(r.source ?? "")).slice(0, 80),
      time: (num(r.datetime) ?? 0) * 1000,
      summary: decode(String(r.summary ?? "")).slice(0, 400) || null,
    }))
    .filter((n) => n.title && n.url);
}

const simple = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// A summary that only repeats the headline (common in wire news) adds nothing.
function tidy(n: NewsItem): NewsItem {
  const t = simple(n.title.replace(/\s+-\s+[^-]+$/, ""));
  return n.summary && simple(n.summary).startsWith(t.slice(0, 60)) ? { ...n, summary: null } : n;
}

// Newest first, the same story from two places shown once.
function mergeNews(lists: NewsItem[][], limit: number): NewsItem[] {
  const seen = new Set<string>();
  return lists
    .flat()
    .map(tidy)
    .filter((n) => !n.time || Date.now() - n.time < 21 * 24 * 3600 * 1000) // drop stories older than 3 weeks
    .sort((a, b) => b.time - a.time)
    .filter((n) => {
      const k = n.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 80);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, limit);
}

export async function getMarketNews(limit = 10): Promise<NewsItem[]> {
  const [a, b] = await Promise.all([finnhubNews("/news", { category: "general" }), bingNews("US stock market today")]);
  return mergeNews([a, b], limit);
}

export async function getCompanyNews(symbol: string, name: string, limit = 12): Promise<NewsItem[]> {
  const to = new Date();
  const from = new Date(to.getTime() - 14 * 24 * HOUR * 1000);
  const short = name.replace(/\b(inc|corp|corporation|co|ltd|plc|holdings|group|class [a-c])\b\.?/gi, "").replace(/[.,]/g, " ").trim();
  const [a, b] = await Promise.all([
    finnhubNews("/company-news", { symbol, from: isoDay(from), to: isoDay(to) }),
    bingNews(`${short} ${symbol} stock`),
  ]);
  // Finnhub's company news also lists wider market stories; keep the ones whose headline names the company.
  const firstWord = short.split(/\s+/)[0]?.toLowerCase() ?? "";
  const mentions = (n: NewsItem) => {
    const text = ` ${n.title} `;
    return new RegExp(`\\b${symbol.replace(".", "\\.")}\\b`).test(text) || (firstWord.length > 2 && text.toLowerCase().includes(firstWord));
  };
  return mergeNews([a.filter(mentions), b], limit);
}

// ---- Watchlist ----

export const getWatchlist = () => db.stockWatch.findMany({ orderBy: { createdAt: "asc" } });
