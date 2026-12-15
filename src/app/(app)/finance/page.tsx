import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { CashflowChart, CategoryBars } from "@/components/finance/Charts";
import { MonthSwitcher } from "@/components/finance/MonthSwitcher";
import { Progress, StatCard, StatStrip } from "@/components/ui";
import { currentMonthKey, isMonthKey, monthLabel } from "@/lib/dates";
import {
  getAccountsWithBalances,
  getBudgetStatus,
  getCashflow,
  getCategorySpending,
  getMonthTotals,
} from "@/lib/finance";
import { ACCOUNT_TYPE_LABEL } from "@/lib/types";
import { formatRM, percent } from "@/lib/utils";

export const metadata = { title: "Finance" };

export default async function FinanceOverview({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await requireUser(); // layouts don't re-run on navigation, so each page checks the login itself
  const sp = await searchParams;
  const month = isMonthKey(sp.month) && sp.month <= currentMonthKey() ? sp.month : currentMonthKey();

  const [totals, cashflow, spending, accounts, budgets] = await Promise.all([
    getMonthTotals(month),
    getCashflow(month, 6),
    getCategorySpending(month),
    getAccountsWithBalances(),
    getBudgetStatus(month),
  ]);

  const active = accounts.filter((a) => !a.archived);
  const totalBalance = active.reduce((s, a) => s + a.balance, 0);
  const savingsRate = percent(Math.max(0, totals.net), totals.income);
  const budgeted = budgets.filter((b) => b.monthlyBudget !== null);
  const budgetTotal = budgeted.reduce((s, b) => s + (b.monthlyBudget ?? 0), 0);
  const budgetUsed = budgeted.reduce((s, b) => s + b.used, 0);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <MonthSwitcher month={month} basePath="/finance" />
      </div>

      <StatStrip>
        <StatCard label="Income" value={formatRM(totals.income)} hint={monthLabel(month)} />
        <StatCard label="Spending" value={formatRM(totals.expense)}
          hint={budgetTotal ? `${percent(totals.expense, budgetTotal)}% of ${formatRM(budgetTotal)} budget` : "No budget set"} />
        <StatCard label="Left over" value={formatRM(totals.net)}
          hint={totals.net >= 0 ? "Income minus spending" : "You spent more than you received"} />
        <StatCard label="Savings rate" value={`${savingsRate}%`} hint="Share of income kept" />
      </StatStrip>

      <section className="mt-[34px] grid grid-cols-1 gap-12 @3xl:grid-cols-2 @3xl:gap-14">
        <div>
          <Head title="Cash flow" right="Last 6 months" />
          <div className="pt-3">
            <CashflowChart data={cashflow} />
          </div>
        </div>
        <div>
          <Head title="Spending by category" right={monthLabel(month)} />
          {spending.length ? (
            <CategoryBars items={spending} />
          ) : (
            <p className="row-line text-[13.5px] text-faint">Expenses you record for {monthLabel(month)} will be broken down here.</p>
          )}
        </div>
      </section>

      <section className="mt-12 grid grid-cols-1 items-start gap-12 @3xl:grid-cols-2 @3xl:gap-14">
        <div>
          <Head title="Accounts" right={<Link href="/finance/accounts" className="hover:text-ink">Manage →</Link>} />
          <ul>
            {active.map((a) => (
              <li key={a.id} className="row-line">
                <span className="text-[14px]">{a.name}</span>
                <span className="text-[12.5px] text-faint">{ACCOUNT_TYPE_LABEL[a.type]}</span>
                <span className={`ml-auto text-[14px] tabular-nums ${a.balance < 0 ? "text-negative" : ""}`}>{formatRM(a.balance)}</span>
              </li>
            ))}
            <li className="row-line border-0">
              <span className="text-[13px] text-muted">Total</span>
              <span className="ml-auto text-[14px] font-medium tabular-nums">{formatRM(totalBalance)}</span>
            </li>
          </ul>
        </div>

        <div>
          <Head
            title="Budget"
            right={<Link href="/finance/budget" className="hover:text-ink">{budgeted.length ? `${formatRM(budgetUsed)} of ${formatRM(budgetTotal)} →` : "Set up budget →"}</Link>}
          />
          {budgeted.length ? (
            <ul>
              {budgeted.slice(0, 5).map((b) => {
                const pct = percent(b.used, b.monthlyBudget ?? 0);
                return (
                  <li key={b.id} className="border-b border-line py-3">
                    <div className="mb-2 flex justify-between text-[13.5px]">
                      <span>{b.name}</span>
                      <span className={`tabular-nums ${pct > 100 ? "text-negative" : "text-muted"}`}>
                        {formatRM(b.used)} / {formatRM(b.monthlyBudget ?? 0)}
                      </span>
                    </div>
                    <Progress value={pct} className={pct > 100 ? "[&>div]:bg-negative" : ""} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="row-line text-[13.5px] text-faint">No budget yet. Set monthly limits per category to see how you&apos;re tracking.</p>
          )}
        </div>
      </section>
    </>
  );
}

function Head({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <h2 className="title-section">{title}</h2>
      {right && <span className="text-[12.5px] text-faint">{right}</span>}
    </div>
  );
}
