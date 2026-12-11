"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanSymbol, getProfile, searchSymbols, StockError, titleCase, US_SYMBOL, type SymbolMatch } from "@/lib/stocks";
import type { ActionResult } from "@/lib/types";

const MAX_WATCHED = 20; // each stock costs 2 requests on a page load; 20 keeps it well inside Finnhub's free 60 requests a minute

function done(message?: string): ActionResult {
  revalidatePath("/stocks", "layout");
  return { ok: true, message };
}

export async function findStocks(query: string): Promise<{ results?: SymbolMatch[]; error?: string }> {
  await requireUser();
  try {
    return { results: await searchSymbols(String(query ?? "")) };
  } catch (e) {
    return { error: e instanceof StockError ? e.message : "Search isn't working right now. Try again later." };
  }
}

export async function watchStock(rawSymbol: string): Promise<ActionResult> {
  await requireUser();
  const symbol = cleanSymbol(rawSymbol);
  if (!US_SYMBOL.test(symbol)) return { error: "That isn't a US stock symbol (for example AAPL or MSFT)." };
  if ((await db.stockWatch.count()) >= MAX_WATCHED) return { error: `You can follow up to ${MAX_WATCHED} stocks. Remove one first.` };

  let name = symbol;
  try {
    const p = await getProfile(symbol);
    if (p) name = titleCase(p.name).slice(0, 120);
  } catch (e) {
    return { error: e instanceof StockError ? e.message : "Couldn't check that stock right now. Try again later." };
  }

  try {
    await db.stockWatch.create({ data: { symbol, name } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: `${symbol} is already in your watchlist.` };
    throw e;
  }
  return done(`${symbol} added to your watchlist.`);
}

export async function unwatchStock(rawSymbol: string): Promise<ActionResult> {
  await requireUser();
  const symbol = cleanSymbol(rawSymbol);
  await db.stockWatch.deleteMany({ where: { symbol } });
  return done(`${symbol} removed from your watchlist.`);
}
