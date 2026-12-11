import Link from "next/link";
import { BellRing, CalendarCheck, FolderLock, HeartPulse, History, PieChart, Receipt, Target, Wrench } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { currentMonthKey, formatDay, monthLabel, todayISO } from "@/lib/dates";
import {
  ensureFinanceDefaults,
  getAccountOptions,
  getAccountsWithBalances,
  getBudgetStatus,
  getCashflow,
  getCategoryOptions,
  getCategorySpending,
  getMonthTotals,
  recentTransactions,
} from "@/lib/finance";
import { getUpcoming } from "@/lib/bills";
import { getGoals } from "@/lib/goals";
import { getOverdueTasks, getPlannerItems, getUndatedTasks, taskToItem } from "@/lib/planner";
import { addInterval } from "@/lib/schedule";
import { ItemList } from "@/components/planner/PlannerUI";
import { formatRM, percent } from "@/lib/utils";
import { Greeting } from "@/components/Greeting";
import { DueBadge, ToneBadge } from "@/components/DueBadge";
import { AddRecordButton } from "@/components/finance/AddRecordButton";
import { TxLine } from "@/components/finance/TransactionList";
import { CashflowChart, CategoryBars } from "@/components/finance/Charts";
import { EmptyState, Progress } from "@/components/ui";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  await ensureFinanceDefaults();

  const month = currentMonthKey();
  const today = todayISO();
  const [accounts, totals, budgets, recent, accountOptions, categoryOptions, upcoming, goals, todayItems, overdueTasks, undatedTasks, cashflow, spending] = await Promise.all([
    getAccountsWithBalances(),
    getMonthTotals(month),
    getBudgetStatus(month),
    recentTransactions(6),
    getAccountOptions(),
    getCategoryOptions(),
    getUpcoming(7),
    getGoals(),
    getPlannerItems(today, addInterval(today, "DAY", 1)),
    getOverdueTasks(),
    getUndatedTasks(),
    getCashflow(month, 6),
    getCategorySpending(month),
  ]);
  // Today: overdue tasks first, then today's items, then a few undated tasks.
  const todayList = [...overdueTasks.map(taskToItem), ...todayItems, ...undatedTasks.slice(0, 3).map(taskToItem)].filter(
    (it) => !(it.kind === "bill"), // bills already show in "Coming up"
  );
  const activeGoals = goals.filter((g) => !g.archived);

  const active = accounts.filter((a) => !a.archived);
  const balance = active.reduce((s, a) => s + a.balance, 0);
  const budgetTotal = budgets.reduce((s, b) => s + (b.monthlyBudget ?? 0), 0);
  const savedPct = percent(Math.max(0, totals.net), totals.income);
  const short = monthLabel(month, "short");

  return (
    <>
      <Greeting name={user.name.split(" ")[0]} />

      {/* The three numbers that matter this month */}
      <section className="grid grid-cols-1 gap-4 @lg:grid-cols-2 @3xl:grid-cols-[1.2fr_1fr_1fr] @3xl:gap-5">
        <div className="card-hero p-6 @lg:col-span-2 @3xl:col-span-1">
          <p className="text-[13px] opacity-80">Total balance · {active.length} account{active.length === 1 ? "" : "s"}</p>
          <p className="mt-3 text-[30px] font-semibold tracking-tight tabular-nums">{formatRM(balance)}</p>
          <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--hero-ink)_18%,transparent)]">
            <div className="h-full rounded-full bg-sand" style={{ width: `${savedPct}%` }} />
          </div>
          <p className="mt-2.5 text-[13px] opacity-80">
            {totals.income ? `${savedPct}% of income kept this month` : "Record your income to see how much you keep"}
          </p>
        </div>
        <div className="card p-6">
          <p className="text-[13px] text-muted">Income · {short}</p>
          <p className="mt-3 text-[30px] font-semibold tracking-tight tabular-nums">{formatRM(totals.income)}</p>
          <p className="mt-5 text-[13px] text-positive">MARA, pocket money and more</p>
        </div>
        <div className="card p-6">
          <p className="text-[13px] text-muted">Spent · {short}</p>
          <p className="mt-3 text-[30px] font-semibold tracking-tight tabular-nums">{formatRM(totals.expense)}</p>
          {budgetTotal ? (
            <>
              <Progress value={percent(totals.expense, budgetTotal)} className="mt-5" />
              <p className="mt-2.5 text-[13px] text-muted">
                {percent(totals.expense, budgetTotal)}% of {formatRM(budgetTotal)} budget
              </p>
            </>
          ) : (
            <p className="mt-5 text-[13px] text-muted">No budget set yet</p>
          )}
        </div>
      </section>

      {/* Shown here when the Today panel isn't on screen (smaller windows, or hidden) */}
      <section className="today-fallback mt-12 grid grid-cols-1 gap-5 @3xl:grid-cols-2">
        <div>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="title-section">Coming up</h2>
            <span className="text-[13px] text-muted">Next 7 days & reminders</span>
          </div>
          <div className="card overflow-hidden">
            {upcoming.length ? (
              <ul className="divide-y divide-line">
                {upcoming.map((u) => {
                  const Icon = u.kind === "bill" ? Receipt : u.kind === "document" ? FolderLock : u.kind === "health" ? HeartPulse : Wrench;
                  return (
                    <li key={u.key}>
                      <Link href={u.href} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-subtle/60">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-subtle">
                          <Icon className="size-[18px] text-muted" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-medium">{u.name}</span>
                          <span className="block text-[13px] text-muted">{formatDay(u.dueDate)}</span>
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1">
                          {u.amount !== null && <span className="text-[14px] font-medium tabular-nums">{formatRM(u.amount)}</span>}
                          {u.badge ? <ToneBadge tone={u.badge.tone} label={u.badge.label} /> : <DueBadge date={u.dueDate} variant={u.kind === "document" ? "expiry" : "due"} remindDays={u.remindDays} />}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState icon={BellRing} title="Nothing due" text="Bills, appointments and expiring documents will show here." />
            )}
          </div>
        </div>
        <div>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="title-section">Today</h2>
            <Link href="/planner" className="text-[13px] text-muted hover:text-ink">Planner →</Link>
          </div>
          <div className="card overflow-hidden">
            {todayList.length ? (
              <ItemList items={todayList.slice(0, 8)} />
            ) : (
              <EmptyState icon={CalendarCheck} title="A clear day" text="Tasks, events and appointments for today will appear here." />
            )}
          </div>
        </div>
      </section>

      {/* Money at a glance */}
      <section className="mt-12 grid grid-cols-1 gap-5 @3xl:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="title-section">Cash flow</h2>
            <Link href="/finance" className="text-[13px] text-muted hover:text-ink">Finance →</Link>
          </div>
          <div className="card p-6">
            <CashflowChart data={cashflow} />
          </div>
        </div>
        <div>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="title-section">Where it went</h2>
            <span className="text-[13px] text-muted">{monthLabel(month)}</span>
          </div>
          <div className="card p-6">
            {spending.length ? (
              <CategoryBars items={spending} limit={4} />
            ) : (
              <EmptyState icon={PieChart} title="No spending yet" text="This month's expenses will be broken down here." />
            )}
          </div>
        </div>
      </section>

      {/* Recent records and goals */}
      <section className="mt-12 grid grid-cols-1 gap-5 @3xl:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="mb-4 flex min-h-11 items-center justify-between">
            <h2 className="title-section">Recent activity</h2>
            <AddRecordButton accounts={accountOptions} categories={categoryOptions} className="h-9 px-3 text-[14px]" />
          </div>
          <div className="card overflow-hidden">
            {recent.length ? (
              <>
                <div className="divide-y divide-line">
                  {recent.map((r) => <TxLine key={r.id} row={r} />)}
                </div>
                <Link href="/finance/transactions" className="block border-t border-line px-5 py-3 text-[13px] text-muted hover:text-ink">
                  See all records →
                </Link>
              </>
            ) : (
              <EmptyState icon={History} title="No activity yet" text="Add your first income or expense and it will show up here." />
            )}
          </div>
        </div>

        <div>
          <div className="mb-4 flex min-h-11 items-center justify-between">
            <h2 className="title-section">Goals</h2>
            <Link href="/goals" className="text-[13px] text-muted hover:text-ink">All →</Link>
          </div>
          <div className="card p-6">
            {activeGoals.length ? (
              <ul className="space-y-5">
                {activeGoals.slice(0, 4).map((g) => (
                  <li key={g.id}>
                    <div className="mb-2 flex justify-between gap-2 text-[14px]">
                      <span className="truncate">{g.name}</span>
                      <span className="shrink-0 tabular-nums text-muted">{percent(g.saved, g.targetAmount)}%</span>
                    </div>
                    <Progress value={percent(g.saved, g.targetAmount)} />
                    <p className="mt-1.5 text-[12px] text-muted tabular-nums">
                      {formatRM(g.saved)} of {formatRM(g.targetAmount)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Target} title="No goals yet" text="Set a savings target, like an emergency fund or a new laptop." />
            )}
          </div>
        </div>
      </section>
    </>
  );
}
