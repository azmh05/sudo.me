"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { currentMonthKey, formatLongDate, monthLabel, shiftMonth } from "@/lib/dates";
import type { PlannerPageData } from "@/lib/planner-page";
import type { PlannerItem } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AddButtons, ItemList } from "./PlannerUI";

type Props = { calendar: PlannerPageData["calendar"]; today: string };

const dayLink = (d: string) => `/planner/calendar?month=${d.slice(0, 7)}&day=${d}`;
const COLOR = (i: PlannerItem) => (i.kind === "task" ? (i.task?.priority === "HIGH" ? "#ff3b30" : "#ff9500") : i.kind === "event" ? "#007aff" : i.kind === "health" ? "#ff2d55" : "#34c759");
const KINDS = [["High priority", "#ff3b30"], ["Tasks", "#ff9500"], ["Events", "#007aff"], ["Health", "#ff2d55"], ["Bills", "#34c759"]];

/** The small month in the left pane and in a widget. A dot means something is planned. */
export function MiniMonth({ calendar, today }: Props) {
  const busy = new Set(calendar.items.filter((i) => !i.task?.done).map((i) => i.date));
  return (
    <div className="grid grid-cols-7 text-center text-[12.5px] tabular-nums">
      {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="pb-1.5 text-[11px] font-semibold text-faint">{d}</span>)}
      {calendar.cells.map((d) => (
        <Link
          key={d}
          href={dayLink(d)}
          scroll={false}
          aria-label={formatLongDate(d)}
          className={cn("relative mx-auto grid size-[30px] place-items-center rounded-full hover:bg-fill", !d.startsWith(calendar.month) && "text-faint", d === today && "bg-[#ff3b30] font-semibold text-white hover:bg-[#ff3b30]")}
        >
          {Number(d.slice(8))}
          {busy.has(d) && <span className={cn("absolute bottom-[3px] size-1 rounded-full", d === today ? "bg-white" : "bg-accent")} />}
        </Link>
      ))}
    </div>
  );
}

/** The full month, and what's on the day you pick. */
export function MonthBoard({ calendar, today }: Props) {
  const { month, day, cells, items } = calendar;
  const arrow = "grid size-8 place-items-center rounded-lg text-muted hover:bg-fill hover:text-ink";
  const nav = (m: string) => `/planner/calendar?month=${m}`;
  return (
    <>
      <div className="mb-3.5 flex items-center gap-1">
        <h2 className="mr-auto text-[20px] font-bold tracking-[-0.02em]">{monthLabel(month)}</h2>
        <Link href={nav(shiftMonth(month, -1))} scroll={false} className={arrow} aria-label="Previous month"><ChevronLeft className="size-[18px]" /></Link>
        <Link href={nav(currentMonthKey())} scroll={false} className="btn h-[34px] bg-fill text-[13.5px] widgets:rounded-full">Today</Link>
        <Link href={nav(shiftMonth(month, 1))} scroll={false} className={arrow} aria-label="Next month"><ChevronRight className="size-[18px]" /></Link>
      </div>

      <div className="detail-box overflow-hidden">
        <div className="grid grid-cols-7 border-b border-line text-center text-[12.5px] font-medium text-muted">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="py-1.5">{d}</span>)}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            const on = items.filter((it) => it.date === d);
            return (
              <Link
                key={d}
                href={dayLink(d)}
                scroll={false}
                aria-label={`${formatLongDate(d)}, ${on.length} planned`}
                aria-current={d === day ? "date" : undefined}
                className={cn("min-h-[58px] min-w-0 border-line p-1.5 transition-colors hover:bg-fill @min-[620px]:min-h-[92px]", i % 7 && "border-l", i > 6 && "border-t", d === day && "bg-fill")}
              >
                <span className={cn("grid size-6 place-items-center rounded-full text-[13px] font-medium tabular-nums", !d.startsWith(month) && "text-faint", d === today && "bg-[#ff3b30] font-semibold text-white")}>{Number(d.slice(8))}</span>
                <span className="mt-1 flex flex-wrap gap-0.5 @min-[620px]:hidden">
                  {on.slice(0, 4).map((it) => <span key={it.key} className="size-1.5 rounded-full" style={{ background: COLOR(it) }} />)}
                </span>
                <span className="mt-0.5 hidden space-y-[3px] @min-[620px]:block">
                  {on.slice(0, 2).map((it) => (
                    <span key={it.key} className={cn("block truncate rounded-[5px] px-1.5 py-0.5 text-[11.5px] font-medium", it.task?.done && "line-through opacity-60")} style={{ background: `color-mix(in srgb, ${COLOR(it)} 22%, transparent)` }}>
                      {it.title}
                    </span>
                  ))}
                  {on.length > 2 && <span className="block px-1.5 text-[11.5px] text-muted">+{on.length - 2} more</span>}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
        {KINDS.map(([label, color]) => (
          <span key={label} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: color }} />{label}</span>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[16px] font-semibold">{day === today ? "Today" : formatLongDate(day)}</h3>
        <AddButtons date={day} />
      </div>
      <ItemList items={items.filter((it) => it.date === day)} empty="Nothing on this day." />
    </>
  );
}
