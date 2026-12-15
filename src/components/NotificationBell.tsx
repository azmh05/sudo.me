"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { getInbox, markInboxRead, type InboxItem } from "@/app/actions/inbox";
import { cn } from "@/lib/utils";
import { lockState } from "@/lib/lock-state";

const LAST_SHOWN = "bell_last_shown";
const when = new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });

// Shows a laptop pop-up for a new reminder while zak.hub is open, unless this browser already
// gets it as a push notification (so it never shows twice).
async function popUp(items: InboxItem[]) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker?.getRegistration("/").catch(() => undefined);
  if (await reg?.pushManager?.getSubscription().catch(() => null)) return;
  for (const n of items.slice(0, 3)) {
    const opts = { body: n.body, icon: "/icons/icon-192.png", tag: `inbox-${n.id}`, data: { url: n.url } };
    if (reg) await reg.showNotification(n.title, opts);
    else new Notification(n.title, opts);
  }
}

// The bell in the top bar: every reminder lands here, even if push notifications are off or failed.
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [canAsk, setCanAsk] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const load = useCallback(async () => {
    if (lockState.locked) return; // signed out behind the lock screen
    try {
      const r = await getInbox();
      setItems(r.items);
      setUnread(r.unread);
      const last = Number(localStorage.getItem(LAST_SHOWN) ?? 0);
      const fresh = r.items.filter((n) => !n.read && n.id > last);
      if (r.items[0]) localStorage.setItem(LAST_SHOWN, String(Math.max(last, r.items[0].id)));
      if (last && fresh.length) void popUp(fresh); // nothing pops up on the very first visit
    } catch {
      // Signed out or offline: try again next minute.
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(load, 60_000);
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    setCanAsk("Notification" in window && Notification.permission === "default");
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const go = async (n: InboxItem) => {
    setOpen(false);
    if (!n.read) {
      await markInboxRead(n.id);
      void load();
    }
    router.push(n.url);
  };

  const readAll = async () => {
    await markInboxRead();
    void load();
  };

  const ask = async () => {
    const p = await Notification.requestPermission();
    setCanAsk(p === "default");
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={unread ? `${unread} new reminders` : "Reminders"}
        className="relative grid size-9 place-items-center rounded-[9px] text-muted transition-colors hover:bg-subtle hover:text-ink"
      >
        <Bell className="size-[18px]" strokeWidth={1.6} />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold leading-4 text-accent-ink">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[340px] rounded-xl border border-line bg-surface shadow-[var(--pop-shadow)]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-[13.5px] font-medium">Reminders</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-[12.5px] text-muted hover:text-ink">
                Mark all read
              </button>
            )}
          </div>
          {canAsk && (
            <button type="button" onClick={ask} className="w-full border-b border-line px-4 py-2.5 text-left text-[12.5px] text-accent hover:bg-subtle">
              Show reminders as pop-ups on this laptop
            </button>
          )}
          <div className="max-h-[380px] overflow-y-auto">
            {items.length === 0 && <p className="px-4 py-8 text-center text-[13px] text-faint">No reminders yet.</p>}
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n)}
                className="flex w-full gap-3 border-b border-line px-4 py-3 text-left last:border-0 hover:bg-subtle"
              >
                <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-accent")} />
                <span className="min-w-0">
                  <span className={cn("block text-[13.5px]", n.read && "text-muted")}>{n.title}</span>
                  <span className="block truncate text-[12.5px] text-faint">{n.body}</span>
                  <span className="mt-0.5 block text-[11.5px] text-faint">{when.format(new Date(n.createdAt))}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
