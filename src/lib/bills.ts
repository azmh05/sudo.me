import { toAttachmentRow } from "./attachments";
import { db } from "./db";
import { dateToISO, formatTime, isoToDate, todayISO } from "./dates";
import { relativeDay } from "./health-math";
import { addInterval } from "./schedule";
import type { BillRow, UpcomingItem } from "./types";

export async function getBills(): Promise<BillRow[]> {
  const bills = await db.bill.findMany({
    include: { payments: { orderBy: [{ paidDate: "desc" }, { id: "desc" }], take: 12, include: { attachments: { orderBy: { id: "asc" } } } } },
    orderBy: [{ active: "desc" }, { nextDueDate: "asc" }, { name: "asc" }],
  });
  const categoryIds = bills.map((b) => b.categoryId).filter((x): x is number => x !== null);
  const categories = await db.category.findMany({ where: { id: { in: categoryIds } }, select: { id: true, name: true } });
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const accounts = new Map((await db.account.findMany({ select: { id: true, name: true } })).map((a) => [a.id, a.name]));

  return bills.map((b) => ({
    id: b.id,
    name: b.name,
    amount: b.amount,
    frequency: b.frequency,
    nextDueDate: dateToISO(b.nextDueDate),
    remindDays: b.remindDays,
    accountId: b.accountId,
    categoryId: b.categoryId,
    categoryName: b.categoryId ? names.get(b.categoryId) ?? null : null,
    accountName: b.accountId ? accounts.get(b.accountId) ?? null : null,
    note: b.note,
    active: b.active,
    payments: b.payments.map((p) => ({
      id: p.id,
      dueDate: dateToISO(p.dueDate),
      paidDate: dateToISO(p.paidDate),
      amount: p.amount,
      recorded: p.transactionId !== null,
      files: p.attachments.map(toAttachmentRow),
    })),
  }));
}

// Bills inside their reminder window (or overdue), plus documents
// that are inside their own reminder window (e.g. 30 days before expiry) or expired.
export async function getUpcoming(days = 7): Promise<UpcomingItem[]> {
  const until = isoToDate(addInterval(todayISO(), "DAY", days))!;
  const docUntil = isoToDate(addInterval(todayISO(), "DAY", 365))!;
  const farthest = isoToDate(addInterval(todayISO(), "DAY", 31))!; // longest bill/upkeep reminder option
  const [bills, records, appts, checkups] = await Promise.all([
    db.bill.findMany({ where: { active: true, nextDueDate: { lte: farthest } } }),
    db.personalRecord.findMany({
      where: { expiryDate: { not: null, lte: docUntil } },
      select: { id: true, title: true, expiryDate: true, remindDays: true },
    }),
    db.healthAppointment.findMany({ where: { status: "BOOKED", date: { lte: until } } }),
    db.healthCheckup.findMany({
      where: { active: true, nextDueDate: { not: null, lte: isoToDate(addInterval(todayISO(), "DAY", 180))! } },
      include: { appointments: { where: { status: "BOOKED", date: { gte: isoToDate(todayISO())! } }, take: 1 } },
    }),
  ]);
  const today = todayISO();
  return [
    // Each bill/item shows from its own "remind me" window (or once overdue).
    ...bills.filter((b) => dateToISO(b.nextDueDate) <= addInterval(today, "DAY", b.remindDays)).map((b) => ({
      key: `b${b.id}`,
      kind: "bill" as const,
      name: b.name,
      amount: b.amount,
      dueDate: dateToISO(b.nextDueDate),
      href: `/finance/bills?item=b${b.id}`,
    })),
    ...records
      .map((r) => ({ r, iso: dateToISO(r.expiryDate!) }))
      .filter(({ r, iso }) => iso <= addInterval(today, "DAY", r.remindDays))
      .map(({ r, iso }) => ({
        key: `r${r.id}`,
        kind: "document" as const,
        name: r.title,
        amount: null,
        dueDate: iso,
        remindDays: r.remindDays,
        href: `/records?item=${r.id}`,
      })),
    // Booked appointments in the next week (or passed but not marked done yet).
    ...appts.map((a) => {
      const date = dateToISO(a.date);
      const past = date < today;
      return {
        key: `h${a.id}`,
        kind: "health" as const,
        name: a.title,
        amount: null,
        dueDate: date,
        href: `/health?item=a${a.id}`,
        badge: past
          ? { tone: "overdue" as const, label: "Mark as done" }
          : { tone: "soon" as const, label: `${relativeDay(date)}${a.time ? ` · ${formatTime(a.time)}` : ""}` },
      };
    }),
    // Check-ups that are in their "time to book" window and not booked yet.
    ...checkups
      .filter((c) => c.appointments.length === 0 && dateToISO(c.nextDueDate!) <= addInterval(today, "DAY", c.bookLeadDays))
      .map((c) => {
        const date = dateToISO(c.nextDueDate!);
        return {
          key: `c${c.id}`,
          kind: "health" as const,
          name: c.name,
          amount: null,
          dueDate: date,
          href: `/health?item=c${c.id}`,
          badge: { tone: date < today ? ("overdue" as const) : ("soon" as const), label: "Time to book" },
        };
      }),
  ].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}
