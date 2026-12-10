"use server";

import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateToISO, formatDay } from "@/lib/dates";
import { formatRM } from "@/lib/utils";

export type SearchHit = { key: string; group: string; title: string; sub?: string; href: string };

// Search used by the Ctrl+K box. Read-only, owner only.
// Looks at names and titles only — never document numbers, notes on records or journal text.
export async function searchHub(raw: string): Promise<SearchHit[]> {
  if (!(await getCurrentUser())) return [];
  const q = String(raw ?? "").trim().slice(0, 60);
  if (q.length < 2) return [];
  const has = { contains: q };
  const take = 5;

  const [txs, bills, upkeep, goals, records, tasks, events, appts] = await Promise.all([
    db.transaction.findMany({
      where: { OR: [{ note: has }, { category: { name: has } }] },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      take,
      select: { id: true, type: true, amount: true, date: true, note: true, category: { select: { name: true } } },
    }),
    db.bill.findMany({ where: { name: has }, take, select: { id: true, name: true, amount: true, active: true } }),
    db.maintenanceItem.findMany({ where: { name: has }, take, select: { id: true, name: true, groupLabel: true } }),
    db.goal.findMany({ where: { name: has }, take, select: { id: true, name: true, archived: true } }),
    db.personalRecord.findMany({
      where: { OR: [{ title: has }, { issuer: has }] },
      take,
      select: { id: true, title: true, issuer: true },
    }),
    db.task.findMany({
      where: { title: has },
      orderBy: [{ done: "asc" }, { dueDate: "asc" }],
      take,
      select: { id: true, title: true, done: true, dueDate: true },
    }),
    db.plannerEvent.findMany({ where: { title: has }, orderBy: { date: "desc" }, take, select: { id: true, title: true, date: true } }),
    db.healthAppointment.findMany({ where: { title: has }, orderBy: { date: "desc" }, take, select: { id: true, title: true, date: true } }),
  ]);

  const TX_LABEL = { INCOME: "Income", EXPENSE: "Spent", TRANSFER: "Transfer" } as const;

  return [
    ...txs.map((t) => ({
      key: `t${t.id}`,
      group: "Finance records",
      title: t.note || t.category?.name || TX_LABEL[t.type],
      sub: `${TX_LABEL[t.type]} ${formatRM(t.amount)} · ${formatDay(dateToISO(t.date))}`,
      href: `/finance/transactions?month=all&q=${encodeURIComponent(q)}`,
    })),
    ...bills.map((b) => ({
      key: `b${b.id}`,
      group: "Bills",
      title: b.name,
      sub: `${formatRM(b.amount)}${b.active ? "" : " · paused"}`,
      href: "/bills",
    })),
    ...upkeep.map((m) => ({ key: `m${m.id}`, group: "Maintenance", title: m.name, sub: m.groupLabel ?? undefined, href: "/bills/maintenance" })),
    ...goals.map((g) => ({ key: `g${g.id}`, group: "Goals", title: g.name, sub: g.archived ? "Archived" : undefined, href: "/goals" })),
    ...records.map((r) => ({ key: `r${r.id}`, group: "Records", title: r.title, sub: r.issuer ?? undefined, href: "/records" })),
    ...tasks.map((t) => ({
      key: `k${t.id}`,
      group: "Tasks",
      title: t.title,
      sub: [t.done ? "Done" : null, t.dueDate ? formatDay(dateToISO(t.dueDate)) : null].filter(Boolean).join(" · ") || undefined,
      href: "/planner/tasks",
    })),
    ...events.map((e) => ({
      key: `e${e.id}`,
      group: "Events",
      title: e.title,
      sub: formatDay(dateToISO(e.date)),
      href: `/planner/calendar?month=${dateToISO(e.date).slice(0, 7)}&day=${dateToISO(e.date)}`,
    })),
    ...appts.map((a) => ({ key: `a${a.id}`, group: "Health", title: a.title, sub: formatDay(dateToISO(a.date)), href: "/health" })),
  ];
}
