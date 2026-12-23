import { hasEncryptionKey } from "./crypto";
import { currentMonthKey, isMonthKey, isoToDate, todayISO } from "./dates";
import { getJournalEntry, getJournalList, getPlannerItems, getTaskList } from "./planner";
import { addInterval } from "./schedule";

export type PlannerView = "today" | "all" | "calendar" | "journal";

// Everything the Planner page shows. Each view has its own address, but they all share this.
export async function getPlannerPage(view: PlannerView, sp: { month?: string; day?: string; date?: string }) {
  const today = todayISO();
  const month = isMonthKey(sp.month) ? sp.month : currentMonthKey();
  const day = sp.day && isoToDate(sp.day) && sp.day.startsWith(month) ? sp.day : today.startsWith(month) ? today : `${month}-01`;

  // The month grid starts on the Monday on or before the 1st and shows full weeks.
  const first = `${month}-01`;
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const start = addInterval(first, "DAY", -lead);
  const daysInMonth = Number(addInterval(addInterval(first, "MONTH", 1), "DAY", -1).slice(8));
  const cells = Array.from({ length: Math.ceil((lead + daysInMonth) / 7) * 7 }, (_, i) => addInterval(start, "DAY", i));

  // ?date= opens one day of the journal, also when nothing is written there yet.
  const date = view === "journal" && sp.date && isoToDate(sp.date) && sp.date <= today ? sp.date : null;
  const [tasks, week, monthItems, journal, entry] = await Promise.all([
    getTaskList(),
    getPlannerItems(today, addInterval(today, "DAY", 8)),
    getPlannerItems(cells[0], addInterval(cells[cells.length - 1], "DAY", 1)),
    getJournalList(),
    date ? getJournalEntry(date) : null,
  ]);
  return { view, today, tasks, week, calendar: { month, day, cells, items: monthItems }, journal, date, entry, encrypted: hasEncryptionKey() };
}
export type PlannerPageData = Awaited<ReturnType<typeof getPlannerPage>>;
