import Link from "next/link";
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
import { Bell, CalendarCheck, ChartColumn, ChartPie, Target, Wallet, type LucideIcon } from "lucide-react";
import { cn, formatRM, percent } from "@/lib/utils";
import { Greeting } from "@/components/Greeting";
import { getGreetingName } from "@/lib/profile";
import { DueBadge } from "@/components/DueBadge";
import { AddRecordButton } from "@/components/finance/AddRecordButton";
import { TxLine } from "@/components/finance/TransactionList";
import { CashflowChart, CategoryBars } from "@/components/finance/Charts";
import { BigRM, Progress, StatStrip } from "@/components/ui";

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

  const dueThisWeek = upcoming.filter((u) => u.dueDate <= addInterval(today, "DAY", 7)).length;
  const kept = Math.max(0, totals.net);

  // A card's title. In the Widgets layout it gets a small coloured icon, like an iPad widget.
  const Head = ({ title, right, icon: Icon, color }: { title: string; right?: React.ReactNode; icon: LucideIcon; color: string }) => (
    <div className="mb-1.5 flex items-center justify-between gap-3" style={{ "--h": color } as React.CSSProperties}>
      <h2 className="title-section flex items-center gap-2 widgets:text-[var(--h)]">
        <Icon className="hidden size-4 widgets:inline" strokeWidth={2} />
        {title}
      </h2>
      {right && <span className="text-[12.5px] text-accent [&_a]:hover:underline">{right}</span>}
    </div>
  );
  const box = "card min-w-0 px-5 pb-3 pt-4";

  return (
    <>
      <Greeting name={await getGreetingName(user.name)} dueThisWeek={dueThisWeek} />

      {/* The four numbers that matter this month */}
      <StatStrip>
        <div>
          <p className="text-[12.5px] text-muted">Balance</p>
          <p className="mt-1.5 text-[24px] font-semibold tracking-[-0.025em]"><BigRM sen={balance} /></p>
          <p className="mt-1.5 text-[12px] text-muted">{active.length} account{active.length === 1 ? "" : "s"}</p>
        </div>
        <div>
          <p className="text-[12.5px] text-muted">Income · {short}</p>
          <p className="mt-1.5 text-[24px] font-semibold tracking-[-0.025em]"><BigRM sen={totals.income} /></p>
          <p className="mt-1.5 text-[12px] text-muted">MARA, pocket money and more</p>
        </div>
        <div>
          <p className="text-[12.5px] text-muted">Spent · {short}</p>
          <p className="mt-1.5 text-[24px] font-semibold tracking-[-0.025em]"><BigRM sen={totals.expense} /></p>
          <p className="mt-1.5 text-[12px] text-muted">
            {budgetTotal ? `${percent(totals.expense, budgetTotal)}% of ${formatRM(budgetTotal, { cents: false })} budget` : totals.income ? `${percent(totals.expense, totals.income)}% of income` : "No budget set yet"}
          </p>
        </div>
        <div>
          <p className="text-[12.5px] text-muted">Kept</p>
          <p className="mt-1.5 text-[24px] font-semibold tracking-[-0.025em] tabular-nums">{savedPct}%</p>
          <p className="mt-1.5 text-[12px] text-muted">{totals.income ? `${formatRM(kept, { cents: false })} saved` : "Record your income to see it"}</p>
        </div>
      </StatStrip>

      <section className="mt-[var(--gap)] grid grid-flow-dense grid-cols-1 gap-[var(--gap)] @3xl:grid-cols-2 widgets:@5xl:grid-cols-4">
        <div className={cn(box, "widgets:@5xl:col-span-2")}>
          <Head title="Coming up" right="Next 7 days" icon={Bell} color="#ff9500" />
          {upcoming.length ? (
            <ul className="[&>li:last-child>a]:border-b-0">
              {upcoming.map((u, i) => (
                <li key={u.key}>
                  <Link href={u.href} className="row-line group">
                    <span className={i === 0 ? "size-2 shrink-0 rounded-full bg-[#ff9500]" : "size-2 shrink-0 rounded-full bg-faint"} />
                    <span className="truncate text-[14px] group-hover:opacity-80">{u.name}</span>
                    <span className="ml-auto hidden shrink-0 text-[12.5px] text-muted sm:inline">{formatDay(u.dueDate)}</span>
                    <span className="w-[86px] shrink-0 text-right text-[14px] tabular-nums">
                      {u.amount !== null ? (
                        formatRM(u.amount)
                      ) : u.badge ? (
                        <span className="text-muted">{u.badge.label}</span>
                      ) : (
                        <DueBadge date={u.dueDate} variant={u.kind === "document" ? "expiry" : "due"} remindDays={u.remindDays} />
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-[13.5px] text-faint">Nothing due. Bills, appointments and expiring documents show here.</p>
          )}
        </div>

        <div className={cn(box, "widgets:@5xl:col-span-1 widgets:@5xl:row-span-2")}>
          <Head title="Today" right={<Link href="/planner">Planner</Link>} icon={CalendarCheck} color="#ff3b30" />
          {todayList.length ? (
            <ItemList items={todayList.slice(0, 8)} flat />
          ) : (
            <p className="py-3 text-[13.5px] text-faint">A clear day. Tasks and events for today show here.</p>
          )}
        </div>

        <div className={cn(box, "widgets:@5xl:col-span-1 widgets:@5xl:row-span-2")}>
          <Head title="Goals" right={<Link href="/goals">All</Link>} icon={Target} color="#ff9500" />
          {activeGoals.length ? (
            <ul className="[&>li:last-child]:border-b-0">
              {activeGoals.slice(0, 4).map((g) => (
                <li key={g.id} className="border-b border-line py-3.5">
                  <div className="mb-2 flex justify-between gap-2 text-[14px]">
                    <span className="truncate">{g.name}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{percent(g.saved, g.targetAmount)}%</span>
                  </div>
                  <Progress value={percent(g.saved, g.targetAmount)} />
                  <p className="mt-1.5 text-[12px] text-muted tabular-nums">
                    {formatRM(g.saved)} of {formatRM(g.targetAmount)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-[13.5px] text-faint">No goals yet. Set a savings target, like a new laptop.</p>
          )}
        </div>

        <div className={cn(box, "widgets:@5xl:col-span-2")}>
          <Head title="Where it went" right={monthLabel(month)} icon={ChartPie} color="#af52de" />
          {spending.length ? (
            <CategoryBars items={spending} limit={4} />
          ) : (
            <p className="py-3 text-[13.5px] text-faint">No spending yet this month.</p>
          )}
        </div>

        <div className={cn(box, "pb-4 widgets:@5xl:col-span-2")}>
          <Head title="Cash flow" right={<Link href="/finance">Last 6 months</Link>} icon={ChartColumn} color="#007aff" />
          <div className="pt-3">
            <CashflowChart data={cashflow} />
          </div>
        </div>

        <div className={cn(box, "widgets:@5xl:col-span-2")}>
          <div className="mb-1.5 flex items-center justify-between">
            <h2 className="title-section flex items-center gap-2 widgets:text-[#34c759]">
              <Wallet className="hidden size-4 widgets:inline" strokeWidth={2} />
              Recent activity
            </h2>
            <AddRecordButton accounts={accountOptions} categories={categoryOptions} className="h-8 px-2.5 text-[12.5px]" />
          </div>
          {recent.length ? (
            <>
              <div className="divide-y divide-line">
                {recent.map((r) => <TxLine key={r.id} row={r} flat />)}
              </div>
              <Link href="/finance/transactions" className="mt-2 inline-block text-[12.5px] text-accent hover:underline">
                See all records
              </Link>
            </>
          ) : (
            <p className="py-3 text-[13.5px] text-faint">No activity yet. Add your first income or expense.</p>
          )}
        </div>
      </section>
    </>
  );
}
