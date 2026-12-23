import { requireUser } from "@/lib/auth";
import { currentMonthKey, todayISO } from "@/lib/dates";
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
import { Dashboard } from "@/components/Dashboard";
import { Greeting } from "@/components/Greeting";
import { getGreetingName } from "@/lib/profile";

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
  const active = accounts.filter((a) => !a.archived);

  return (
    <>
      <Greeting name={await getGreetingName(user.name)} dueThisWeek={upcoming.filter((u) => u.dueDate <= addInterval(today, "DAY", 7)).length} />
      <Dashboard
        data={{
          month,
          balance: active.reduce((s, a) => s + a.balance, 0),
          accountCount: active.length,
          totals,
          budgetTotal: budgets.reduce((s, b) => s + (b.monthlyBudget ?? 0), 0),
          today: todayList,
          upcoming,
          goals: goals.filter((g) => !g.archived),
          spending,
          cashflow,
          recent,
          accounts: accountOptions,
          categories: categoryOptions,
        }}
      />
    </>
  );
}
