import Link from "next/link";
import { getUpcoming } from "@/lib/bills";
import { formatDay, formatTime, monthLabel, todayISO } from "@/lib/dates";
import { getOverdueTasks, getPlannerItems, getUndatedTasks, taskToItem } from "@/lib/planner";
import { addInterval } from "@/lib/schedule";
import type { PlannerItem } from "@/lib/types";
import { cn, formatRM } from "@/lib/utils";
import { HideTodayButton } from "./AppShell";
import { DueBadge, ToneBadge } from "./DueBadge";
import { PanelFlower } from "./Flowers";
import { KindIcon, TaskCheck } from "./planner/PlannerUI";

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

// Right-hand panel: this month, today's tasks and what's coming up.
export async function TodayPanel() {
  const today = todayISO();
  const month = today.slice(0, 7);
  const first = `${month}-01`;
  const weekday = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const gridStart = addInterval(first, "DAY", -weekday);
  const nextMonth = addInterval(first, "MONTH", 1);
  const weeks = Math.ceil((weekday + (new Date(`${nextMonth}T00:00:00Z`).getTime() - new Date(`${first}T00:00:00Z`).getTime()) / 86_400_000) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addInterval(gridStart, "DAY", i));

  const [monthItems, overdue, undated, upcoming] = await Promise.all([
    getPlannerItems(gridStart, addInterval(gridStart, "DAY", weeks * 7)),
    getOverdueTasks(),
    getUndatedTasks(),
    getUpcoming(14),
  ]);

  const busy = new Set(monthItems.filter((it) => !(it.task?.done)).map((it) => it.date));
  const todays = monthItems.filter((it) => it.date === today && it.kind !== "bill");
  const list: PlannerItem[] = [...overdue.map(taskToItem), ...todays, ...undated.slice(0, 2).map(taskToItem)].slice(0, 6);

  return (
    <div className="relative min-h-full px-6 pb-40 pt-8">
      <div className="flex items-baseline justify-between">
        <h2 className="font-serif text-[30px] leading-none">Today</h2>
        <HideTodayButton />
      </div>

      {/* Mini calendar */}
      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <Link href={`/planner/calendar?month=${month}`} className="text-[13px] font-medium hover:underline">
            {monthLabel(month)}
          </Link>
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] text-muted">
          {WEEK.map((d, i) => (
            <span key={i} className="py-1.5">{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 text-center text-[12.5px]">
          {cells.map((d) => {
            const inMonth = d.startsWith(month);
            const isToday = d === today;
            return (
              <Link
                key={d}
                href={`/planner/calendar?month=${d.slice(0, 7)}&day=${d}`}
                className="relative grid h-9 place-items-center"
              >
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full tabular-nums transition-colors",
                    isToday ? "bg-accent font-semibold text-accent-ink" : "hover:bg-subtle",
                    !inMonth && !isToday && "text-muted/60",
                  )}
                >
                  {Number(d.slice(8))}
                </span>
                {busy.has(d) && !isToday && <span className="absolute bottom-0.5 size-1 rounded-full bg-negative/80" />}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Tasks & today's plans */}
      <div className="mt-7">
        <div className="mb-1 flex items-center justify-between">
          <p className="eyebrow">Tasks</p>
          <Link href="/planner" className="text-[12px] text-muted hover:text-ink">Planner →</Link>
        </div>
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((it) => {
              const sub = [
                it.date && it.date < today ? formatDay(it.date) : null,
                it.kind === "task" && it.time ? formatTime(it.time) : null,
                it.kind === "task" && !it.date ? "Anytime" : it.sub,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={it.key} className="flex items-start gap-3 py-3">
                  <span className="mt-0.5">{it.task ? <TaskCheck task={it.task} size="sm" /> : <KindIcon kind={it.kind} />}</span>
                  <Link href={it.href ?? "/planner"} className="min-w-0 flex-1">
                    <span className={cn("block truncate text-[14px]", it.task?.done && "text-muted line-through")}>{it.title}</span>
                    {sub && (
                      <span className={cn("block truncate text-[12px]", it.date && it.date < today ? "text-negative" : "text-muted")}>
                        {sub}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-3 text-[13px] text-muted">A clear day. Add a task with + New.</p>
        )}
      </div>

      {/* Coming up */}
      <div className="mt-7">
        <p className="eyebrow mb-1">Coming up</p>
        {upcoming.length ? (
          <ul className="divide-y divide-line">
            {upcoming.slice(0, 5).map((u) => (
              <li key={u.key}>
                <Link href={u.href} className="flex items-center gap-3 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px]">{u.name}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {u.amount !== null ? formatRM(u.amount) : formatDay(u.dueDate)}
                    </span>
                  </span>
                  {u.badge ? (
                    <ToneBadge tone={u.badge.tone} label={u.badge.label} />
                  ) : (
                    <DueBadge date={u.dueDate} variant={u.kind === "document" ? "expiry" : "due"} remindDays={u.remindDays} />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-3 text-[13px] text-muted">Nothing due in the next two weeks.</p>
        )}
      </div>

      <PanelFlower />
    </div>
  );
}
