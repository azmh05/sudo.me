import { getBills } from "./bills";
import { currentMonthKey, isMonthKey, monthLabel, shiftMonth } from "./dates";
import {
  ensureFinanceDefaults,
  findTransactions,
  getAccountsWithBalances,
  getBudgetStatus,
  getCashflow,
  getCategoryOptions,
  getCategorySpending,
  getMonthTotals,
} from "./finance";
import { buildTxFilter, txFilterQuery, type TxFilterParams } from "./tx-filter";

export type FinanceView = "bills" | "records" | "budget" | "overview" | "accounts" | "categories";
export const TX_LIMIT = 500;

// Everything the Finance page shows. Each view has its own address, but they all share this.
export async function getFinancePage(view: FinanceView, sp: TxFilterParams) {
  await ensureFinanceDefaults();
  const now = currentMonthKey();
  // Overview can look back at earlier months; everything else is about this month.
  const month = view === "overview" && isMonthKey(sp.month) && sp.month <= now ? sp.month : now;
  const filter = buildTxFilter(view === "records" ? sp : {});
  const [accounts, categories, bills, budgets, totals, cashflow, spending, records, monthRecords] = await Promise.all([
    getAccountsWithBalances(),
    getCategoryOptions(),
    getBills(),
    getBudgetStatus(month),
    getMonthTotals(month),
    getCashflow(month, 6),
    getCategorySpending(month),
    findTransactions(filter.where, TX_LIMIT),
    view === "records" ? findTransactions(buildTxFilter({}).where, TX_LIMIT) : null,
  ]);
  return {
    view,
    accounts,
    categories,
    bills,
    budgets,
    totals,
    cashflow,
    spending,
    records,
    /** This month's records, for the budget details. */
    monthRecords: monthRecords ?? records,
    month: { key: month, label: monthLabel(month), short: monthLabel(month, "short"), isNow: month === now },
    filter: {
      month: filter.month,
      type: filter.type ?? "",
      account: filter.accountId ? String(filter.accountId) : "",
      category: filter.categoryId ? String(filter.categoryId) : "",
      q: filter.q ?? "",
      query: txFilterQuery(filter),
    },
    months: Array.from({ length: 24 }, (_, i) => shiftMonth(now, -i)).map((k) => ({ key: k, label: monthLabel(k) })),
  };
}
export type FinancePageData = Awaited<ReturnType<typeof getFinancePage>>;
