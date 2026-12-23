"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Bell, CalendarCheck, ChartColumn, ChartPie, FileText, HeartPulse, PiggyBank, Target, Wallet } from "lucide-react";
import { formatDay, monthLabel } from "@/lib/dates";
import { billLook, categoryLook } from "@/lib/finance-look";
import { dueInfo, expiryInfo } from "@/lib/schedule";
import type { AccountOption, CategoryOption, GoalRow, PlannerItem, TxRow, UpcomingItem } from "@/lib/types";
import { formatRM, percent } from "@/lib/utils";
import { AddRecordButton } from "./finance/AddRecordButton";
import { CashflowChart, CategoryBars } from "./finance/Charts";
import { txAccount, txAmount, txTitle } from "./finance/tx-text";
import { GOAL_LOOK } from "./goals/goal-look";
import { Board, BoardCard, FlowLegend, KpiCard } from "./panes/board";
import { Amount, Bar, dueTone, Pill, Tile } from "./panes/parts";
import { ItemList } from "./planner/PlannerUI";

export type DashboardData = {
  month: string;
  balance: number;
  accountCount: number;
  totals: { income: number; expense: number; net: number };
  budgetTotal: number;
  today: PlannerItem[];
  upcoming: UpcomingItem[];
  goals: GoalRow[];
  spending: { name: string; amount: number }[];
  cashflow: { key: string; label: string; income: number; expense: number }[];
  recent: TxRow[];
  accounts: AccountOption[];
  categories: CategoryOption[];
};

const ROW = "-mx-2 flex items-center gap-[11px] rounded-[9px] p-2 transition-colors hover:bg-fill";

export function Dashboard({ data: d }: { data: DashboardData }) {
  const short = monthLabel(d.month, "short");
  return (
    <Board>
      <KpiCard icon={Wallet} color="#007aff" ink="var(--accent)" label="Balance" value={formatRM(d.balance)} hint={`${d.accountCount} account${d.accountCount === 1 ? "" : "s"}`} href="/finance/overview" />
      <KpiCard icon={ArrowDownLeft} color="#34c759" ink="var(--positive)" label={`Income · ${short}`} value={formatRM(d.totals.income)} hint="Allowance and pocket money" href="/finance/transactions?type=INCOME" />
      <KpiCard
        icon={ArrowUpRight} color="#ff9500" ink="var(--warning)" label={`Spent · ${short}`} value={formatRM(d.totals.expense)} href="/finance/transactions?type=EXPENSE"
        hint={d.budgetTotal ? `${percent(d.totals.expense, d.budgetTotal)}% of ${formatRM(d.budgetTotal)} budget` : d.totals.income ? `${percent(d.totals.expense, d.totals.income)}% of income` : "No budget set yet"}
      />
      <KpiCard icon={PiggyBank} color="#af52de" ink="var(--purple)" label="Kept" value={`${percent(Math.max(0, d.totals.net), d.totals.income)}%`} hint={d.totals.income ? `${formatRM(Math.max(0, d.totals.net))} saved` : "Record your income to see it"} href="/finance/overview" />

      <BoardCard icon={CalendarCheck} ink="var(--negative)" title="Today" right={<Link href="/planner">Planner</Link>} className="widgets:@min-[980px]:col-span-1">
        <ItemList items={d.today.slice(0, 6)} empty="A clear day. Tasks and events for today show here." />
      </BoardCard>

      <BoardCard icon={Bell} ink="var(--warning)" title="Coming up" right="Soon">
        <div className="mt-1.5">
          {d.upcoming.slice(0, 6).map((u) => <UpcomingRow key={u.key} item={u} />)}
          {!d.upcoming.length && <p className="py-1.5 text-muted">Nothing due. Bills, appointments and expiring documents show here.</p>}
        </div>
      </BoardCard>

      <BoardCard icon={Target} ink="var(--warning)" title="Goals" right={<Link href="/goals">All</Link>} className="widgets:@min-[980px]:col-span-1">
        <div className="mt-1.5">
          {d.goals.slice(0, 4).map((g) => (
            <Link key={g.id} href={`/goals?item=${g.id}`} className={ROW}>
              <span className="widgets:hidden"><Tile {...GOAL_LOOK[g.type]} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-2 font-medium">
                  <span className="truncate">{g.name}</span>
                  <Amount>{percent(g.saved, g.targetAmount)}%</Amount>
                </span>
                <Bar value={percent(g.saved, g.targetAmount)} color={GOAL_LOOK[g.type].color} className="my-1.5 hidden widgets:block" />
                <span className="block truncate text-[12.5px] tabular-nums text-muted">{formatRM(g.saved)} of {formatRM(g.targetAmount)}</span>
              </span>
            </Link>
          ))}
          {!d.goals.length && <p className="py-1.5 text-muted">No goals yet. Set a savings target, like a new laptop.</p>}
        </div>
      </BoardCard>

      <BoardCard icon={ChartPie} ink="var(--purple)" title="Where it went" right={monthLabel(d.month)}>
        {d.spending.length ? <CategoryBars items={d.spending} limit={4} /> : <p className="py-3 text-muted">No spending yet this month.</p>}
      </BoardCard>

      <BoardCard icon={ChartColumn} ink="var(--accent)" title="Cash flow" right={<FlowLegend />}>
        <CashflowChart data={d.cashflow} height={190} />
      </BoardCard>

      <BoardCard icon={Wallet} ink="var(--positive)" title="Recent activity" right={<Link href="/finance/transactions">See all</Link>} className="widgets:@min-[700px]:col-span-4">
        <div className="mt-1.5 widgets:@min-[700px]:grid widgets:@min-[700px]:grid-cols-2 widgets:@min-[700px]:gap-x-6">
          {d.recent.map((t) => (
            <Link key={t.id} href={`/finance/transactions?month=${t.date.slice(0, 7)}&item=t${t.id}`} className={ROW}>
              <Tile {...categoryLook(t.categoryName, t.type)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{txTitle(t)}</span>
                <span className="block truncate text-[12.5px] text-muted">{formatDay(t.date)} · {txAccount(t)}</span>
              </span>
              <Amount className={t.type === "INCOME" ? "text-positive" : ""}>{txAmount(t)}</Amount>
            </Link>
          ))}
        </div>
        {!d.recent.length && <p className="py-1.5 text-muted">No activity yet. Add your first income or expense.</p>}
        <AddRecordButton accounts={d.accounts} categories={d.categories} />
      </BoardCard>
    </Board>
  );
}

function UpcomingRow({ item: u }: { item: UpcomingItem }) {
  const doc = u.kind === "document";
  const look = u.kind === "bill" ? billLook(u.name) : u.kind === "health" ? { icon: HeartPulse, color: "#ff2d55" } : { icon: FileText, color: "#007aff" };
  const due = doc ? expiryInfo(u.dueDate, u.remindDays) : dueInfo(u.dueDate);
  return (
    <Link href={u.href} className={ROW}>
      <Tile {...look} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{u.name}</span>
        <span className="block truncate text-[12.5px] text-muted">
          {due.tone === "overdue" && !u.badge ? <span className="text-negative">{due.label}</span> : `${doc ? "Expires " : u.kind === "bill" ? "Due " : ""}${formatDay(u.dueDate)}`}
        </span>
      </span>
      {u.amount !== null ? <Amount>{formatRM(u.amount)}</Amount> : <Pill tone={dueTone((u.badge ?? due).tone)}>{u.badge?.label ?? (due.days < 0 ? "Expired" : due.days === 0 ? "Today" : `${due.days} day${due.days === 1 ? "" : "s"}`)}</Pill>}
    </Link>
  );
}
