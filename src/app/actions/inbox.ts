"use server";

import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export type InboxItem = { id: number; title: string; body: string; url: string; createdAt: string; read: boolean };

// The bell in the top bar: the latest reminders and how many are unread.
export async function getInbox(): Promise<{ items: InboxItem[]; unread: number }> {
  await requireUser();
  const [rows, unread] = await Promise.all([
    db.appNotification.findMany({ orderBy: { id: "desc" }, take: 30 }),
    db.appNotification.count({ where: { readAt: null } }),
  ]);
  return {
    unread,
    items: rows.map((r) => ({ id: r.id, title: r.title, body: r.body, url: r.url, createdAt: r.createdAt.toISOString(), read: !!r.readAt })),
  };
}

export async function markInboxRead(id?: number) {
  await requireUser();
  await db.appNotification.updateMany({ where: { readAt: null, ...(id ? { id } : {}) }, data: { readAt: new Date() } });
}
