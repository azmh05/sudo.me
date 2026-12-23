"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarCheck, CalendarDays, CalendarPlus, Check, CircleCheck, Flag, ListChecks, NotebookPen, Plus, Undo2, Calendar as CalendarIcon } from "lucide-react";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { clearCompletedTasks, saveTask, toggleTask } from "@/app/actions/planner";
import { formatDay, formatLongDate, formatTime, monthLabel, todayISO } from "@/lib/dates";
import type { PlannerPageData } from "@/lib/planner-page";
import { addInterval } from "@/lib/schedule";
import { REMIND_OPTIONS, type JournalRow, type PlannerItem, type TaskRow } from "@/lib/types";
import { cn, percent } from "@/lib/utils";
import { FormError } from "../Modal";
import { Actions, Box, DetailHead, Field, MainButton, NoteBox, Pill, Ring, SoftButton } from "../panes/parts";
import { PanesPage, RingRow, useOpenItem, Widget, WidgetRows, type PaneItem } from "../panes/PanesPage";
import { MiniMonth, MonthBoard } from "./Calendar";
import { JournalDay, moodLook } from "./JournalEditor";
import { KIND_LOOK, PRIORITY_LABEL, TaskCheck, usePlannerEditor } from "./PlannerUI";

const RANK = { HIGH: 0, NORMAL: 1, LOW: 2 } as const;
const remindLabel = (m: number | null) => (m === null ? null : REMIND_OPTIONS.find((o) => o.value === m)?.label);
const whenLabel = (t: TaskRow) => [t.dueDate ? formatDay(t.dueDate) : "Anytime", t.dueTime && formatTime(t.dueTime)].filter(Boolean).join(" · ");

export function PlannerPage({ data }: { data: PlannerPageData }) {
  const { today, tasks, week, calendar, journal, date, entry, encrypted } = data;
  const { setEditing, modal } = usePlannerEditor();
  const router = useRouter();
  const tomorrow = addInterval(today, "DAY", 1);
  const weekEnd = addInterval(today, "DAY", 7);

  const groupOf = (d: string | null) => (view: string) => {
    if (view === "done") return undefined;
    if (!d) return "Anytime";
    if (d < today) return "Overdue";
    if (view === "week") return d === tomorrow ? "Tomorrow" : formatDay(d);
    return d === today ? "Today" : d <= weekEnd ? "Next 7 days" : "Later";
  };

  type Dated = { date: string | null; time: string | null; rank: number; item: PaneItem };
  const taskItems = tasks.map((t): Dated => {
    const d = t.dueDate;
    const views = t.done
      ? ["done", ...(d === today ? ["today"] : [])]
      : ["all", ...(!d || d <= today ? ["today"] : d <= weekEnd ? ["week"] : []), ...(t.priority === "HIGH" ? ["high"] : [])];
    return {
      date: d,
      time: t.dueTime,
      rank: t.done ? 3 : RANK[t.priority],
      item: {
        id: `t${t.id}`,
        title: t.title,
        sub: !t.done && d && d < today ? <span className="text-negative group-data-[on]:text-white">{whenLabel(t)}</span> : whenLabel(t),
        find: t.note ?? "",
        lead: <span className="grid w-9 place-items-center"><TaskCheck task={t} /></span>,
        right: t.priority === "HIGH" && !t.done && <Pill tone="bad">High</Pill>,
        struck: t.done,
        views,
        group: groupOf(d),
        detail: () => <TaskDetail task={t} onEdit={() => setEditing({ kind: "task", task: t })} />,
      },
    };
  });

  // Events, appointments and bills: this week's sit in the lists, the rest can be found with search.
  const others = new Map([...calendar.items, ...week].filter((i) => i.kind !== "task").map((i) => [i.key, i]));
  const otherItems = [...others.values()].map((i): Dated => ({
    date: i.date,
    time: i.time,
    rank: 1,
    item: {
      id: i.key,
      title: i.title,
      sub: [formatDay(i.date), i.sub].filter(Boolean).join(" · "),
      ...KIND_LOOK[i.kind as keyof typeof KIND_LOOK],
      views: i.date === today ? ["today"] : i.date > today && i.date <= weekEnd ? ["week"] : [],
      group: groupOf(i.date),
      detail: () => <OtherDetail item={i} onEdit={i.event ? () => setEditing({ kind: "event", event: i.event }) : undefined} />,
    },
  }));

  const dated = [...taskItems, ...otherItems]
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999") || (a.time ?? "").localeCompare(b.time ?? "") || a.rank - b.rank)
    .map((x) => x.item);

  // Today's page is always there to write in, and so is the day asked for in the address.
  const days = new Map<string, JournalRow | null>([[today, null], ...(date ? [[date, entry] as const] : []), ...journal.map((j) => [j.date, j] as const)]);
  const journalItems = [...days].sort((a, b) => b[0].localeCompare(a[0])).map(([d, j]): PaneItem => ({
    id: `j${d}`,
    title: formatDay(d),
    sub: j ? j.content.split("\n")[0] || moodLook(j.mood).label : "Nothing written yet",
    find: `journal ${j?.content ?? ""}`,
    icon: moodLook(j?.mood ?? null).icon,
    color: moodLook(j?.mood ?? null).color,
    views: ["journal"],
    detail: () => <JournalDay key={d} date={d} entry={j} encrypted={encrypted} />,
  }));

  const items = [...dated, ...journalItems];
  const openIn = (view: string) => items.filter((i) => i.views.includes(view) && !i.struck);
  const todays = tasks.filter((t) => t.dueDate === today);
  const doneToday = todays.filter((t) => t.done).length;
  const last = journal[0];

  return (
    <>
      <PanesPage
        title="Planner"
        status={todays.length > 0 && <Pill tone="ok">{doneToday} of {todays.length} done today</Pill>}
        actions={
          <>
            <SoftButton onClick={() => setEditing({ kind: "event" })}><CalendarPlus /> Add event</SoftButton>
            <MainButton onClick={() => setEditing({ kind: "task" })}><Plus /> Add task</MainButton>
          </>
        }
        find="Search planner"
        view={data.view}
        widgetsView={data.view === "today" ? "all" : data.view}
        base="/planner"
        openItem={date ? `j${date}` : undefined}
        tiles={[
          { id: "today", label: "Today", icon: CalendarCheck, color: "#ff3b30", count: openIn("today").length, above: <QuickAdd key="today" date={today} />, empty: "A clear day. Nothing planned." },
          { id: "week", label: "Next 7 days", icon: CalendarDays, color: "#ff9500", count: openIn("week").length, empty: "Nothing in the next 7 days." },
          { id: "all", label: "All tasks", icon: ListChecks, color: "#5b5b60", href: "/planner/tasks", above: <QuickAdd key="all" />, empty: "No open tasks. Type one above and press Enter." },
          { id: "done", label: "Done", icon: Check, color: "#34c759", above: tasks.some((t) => t.done) && <ClearDone />, empty: "Tasks you finish stay here for 14 days." },
        ]}
        groups={[
          {
            title: "More",
            views: [
              { id: "calendar", label: "Calendar", icon: CalendarIcon, color: "#ff3b30", href: "/planner/calendar", count: "", wide: <MonthBoard calendar={calendar} today={today} /> },
              {
                id: "journal", label: "Journal", icon: NotebookPen, color: "#af52de", href: "/planner/journal", count: journal.length,
                above: (
                  <label className="flex items-center gap-2 text-[13px] text-muted">
                    <span className="flex-1">Write for another day</span>
                    <input type="date" max={today} aria-label="Pick a day to write for" className="input h-[32px] w-[140px] !px-2 text-[13px]" onChange={(e) => e.target.value && e.target.value <= todayISO() && router.push(`/planner/journal?date=${e.target.value}`)} />
                  </label>
                ),
              },
              { id: "high", label: "High priority", icon: Flag, color: "#ff3b30", empty: "No open tasks with high priority." },
            ],
          },
        ]}
        foot={
          <div className="px-1">
            <p className="mb-2 px-1.5 text-[12px] font-semibold text-muted">{monthLabel(calendar.month)}</p>
            <MiniMonth calendar={calendar} today={today} />
          </div>
        }
        items={items}
        widgets={
          <>
            <Widget tall icon={CalendarCheck} title="Today" color="var(--negative)">
              <WidgetRows ids={dated.filter((i) => i.views.includes("today")).slice(0, 6).map((i) => i.id)} empty="A clear day. Nothing planned." />
            </Widget>
            <Widget tall icon={CalendarDays} title="Next 7 days" color="var(--warning)">
              <WidgetRows ids={dated.filter((i) => i.views.includes("week")).slice(0, 6).map((i) => i.id)} empty="Nothing in the next 7 days." />
            </Widget>
            <Widget tall icon={CalendarIcon} title={monthLabel(calendar.month)} color="var(--negative)">
              <div className="mt-3"><MiniMonth calendar={calendar} today={today} /></div>
              <Link href="/planner/calendar" scroll={false} className="btn mt-2 h-[34px] w-full rounded-full bg-fill text-[13.5px]">Open calendar</Link>
            </Widget>
            <Widget icon={CircleCheck} title="Done today" color="var(--positive)">
              <RingRow ring={<Ring value={percent(doneToday, todays.length)} color="#34c759">{doneToday}/{todays.length}</Ring>}>
                {!todays.length ? "No tasks due today" : doneToday === todays.length ? "All done. Nice work." : "Tick a task to fill the ring"}
              </RingRow>
            </Widget>
            <JournalWidget last={last} today={today} />
          </>
        }
      />
      {modal}
    </>
  );
}

function JournalWidget({ last, today }: { last?: JournalRow; today: string }) {
  const open = useOpenItem();
  return (
    <Widget icon={NotebookPen} title="Journal" color="var(--purple)" onClick={() => open(`j${last?.date ?? today}`)}>
      <p className="mt-3 text-[12.5px] text-muted">{last ? [formatDay(last.date), last.mood && `felt ${moodLook(last.mood).label.toLowerCase()}`].filter(Boolean).join(" · ") : "Today"}</p>
      <p className="mt-1 line-clamp-3">{last ? last.content : "Write a few words about your day."}</p>
    </Widget>
  );
}

function TaskDetail({ task: t, onEdit }: { task: TaskRow; onEdit: () => void }) {
  const [busy, start] = useTransition();
  const today = todayISO();
  const tomorrow = addInterval(today, "DAY", 1);
  const move = (dueDate: string) =>
    start(async () => {
      const fd = new FormData();
      fd.set("id", String(t.id));
      fd.set("title", t.title);
      fd.set("dueDate", dueDate);
      fd.set("dueTime", t.dueTime ?? "");
      fd.set("remindMinutes", t.remindMinutes === null ? "" : String(t.remindMinutes));
      fd.set("priority", t.priority);
      fd.set("note", t.note ?? "");
      await saveTask(undefined, fd);
    });
  return (
    <>
      <DetailHead lead={<TaskCheck task={t} size={34} />} title={t.title} sub={whenLabel(t)} onEdit={onEdit} />
      <Actions>
        {t.done ? (
          <SoftButton disabled={busy} onClick={() => start(async () => void (await toggleTask(t.id, false)))}><Undo2 /> Mark as not done</SoftButton>
        ) : (
          <>
            <MainButton disabled={busy} onClick={() => start(async () => void (await toggleTask(t.id, true)))}><Check /> Mark done</MainButton>
            {t.dueDate === tomorrow
              ? <SoftButton disabled={busy} onClick={() => move(today)}><CalendarIcon /> Move to today</SoftButton>
              : <SoftButton disabled={busy} onClick={() => move(tomorrow)}><CalendarIcon /> Move to tomorrow</SoftButton>}
          </>
        )}
      </Actions>
      <Box>
        <Field label="Due">{t.dueDate ? whenLabel(t) : "No date"}</Field>
        <Field label="Priority">{PRIORITY_LABEL[t.priority]}</Field>
        <Field label="Remind me">{remindLabel(t.remindMinutes)}</Field>
      </Box>
      <NoteBox>{t.note}</NoteBox>
    </>
  );
}

const KIND_NAME = { event: "Event", health: "Appointment", bill: "Bill" } as const;
function OtherDetail({ item: i, onEdit }: { item: PlannerItem; onEdit?: () => void }) {
  const kind = i.kind as keyof typeof KIND_LOOK;
  const e = i.event;
  return (
    <>
      <DetailHead {...KIND_LOOK[kind]} title={i.title} sub={KIND_NAME[kind]} onEdit={onEdit} />
      <Box>
        <Field label="Date">{formatLongDate(i.date)}</Field>
        {e ? (
          <>
            <Field label="Time">{e.startTime ? [e.startTime, e.endTime].filter(Boolean).map((x) => formatTime(x!)).join(" to ") : "All day"}</Field>
            <Field label="Location">{e.location}</Field>
            <Field label="Remind me">{remindLabel(e.remindMinutes)}</Field>
          </>
        ) : (
          <Field label={kind === "bill" ? "Amount" : "Details"}>{i.sub}</Field>
        )}
      </Box>
      <NoteBox>{e?.note}</NoteBox>
      {i.href && (
        <Actions>
          <Link href={i.href} className="btn h-[34px] bg-fill widgets:rounded-full">Open in {kind === "bill" ? "Finance" : "Health"}</Link>
        </Actions>
      )}
    </>
  );
}

function ClearDone() {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center justify-between px-1 text-[13px]">
      <span className="text-muted">Finished in the last 14 days</span>
      <button type="button" disabled={pending} onClick={() => confirm("Remove all finished tasks?") && start(async () => void (await clearCompletedTasks()))} className="font-medium text-accent disabled:opacity-60">
        {pending ? "Clearing…" : "Clear all"}
      </button>
    </div>
  );
}

// One-line add: type and press Enter. Date and priority show once you click in it.
function QuickAdd({ date = "" }: { date?: string }) {
  const [state, action, saving] = useActionState(saveTask, undefined);
  const [more, setMore] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const title = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!state?.ok) return;
    form.current?.reset();
    title.current?.focus();
  }, [state]);
  const small = "input h-[32px] min-w-0 !px-2 text-[13px]";

  return (
    <form ref={form} action={action} autoComplete="off" onFocus={() => setMore(true)} className="flex flex-wrap gap-1.5">
      <input ref={title} name="title" maxLength={160} placeholder="Add a task and press Enter" aria-label="New task" className="input h-[34px] min-w-0 flex-1 basis-full text-[14px] widgets:@min-[560px]:basis-60" required />
      <div className={cn("w-full gap-1.5 widgets:@min-[560px]:w-auto", more ? "flex" : "hidden")}>
        <input name="dueDate" type="date" defaultValue={date} aria-label="Due date" className={cn(small, "flex-1")} />
        <select name="priority" defaultValue="NORMAL" aria-label="Priority" className={cn(small, "w-[86px] shrink-0")}>
          <option value="LOW">Low</option>
          <option value="NORMAL">Normal</option>
          <option value="HIGH">High</option>
        </select>
        <button type="submit" disabled={saving} className="btn-primary h-[32px] !px-3 text-[13px]">Add</button>
      </div>
      {state?.error && <FormError message={state.error} />}
    </form>
  );
}
