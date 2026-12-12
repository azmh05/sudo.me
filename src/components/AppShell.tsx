"use client";

import { createContext, useContext, useState } from "react";
import { CalendarDays, ChevronRight } from "lucide-react";
import { TODAY_COOKIE } from "@/lib/ui-prefs";

const TodayCtx = createContext<{ hide: () => void }>({ hide: () => {} });
export const useTodayPanel = () => useContext(TodayCtx);

// Page frame: icon menu · top bar + content · right "Today" panel.
// The Today panel shows on wide screens (1280px+) and can be hidden; it's remembered.
export function AppShell({
  sidebar,
  topbar,
  today,
  initialToday,
  children,
}: {
  sidebar: React.ReactNode;
  topbar: React.ReactNode;
  today: React.ReactNode;
  initialToday: boolean;
  children: React.ReactNode;
}) {
  const [show, setShow] = useState(initialToday);

  function set(next: boolean) {
    setShow(next);
    document.cookie = `${TODAY_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <TodayCtx.Provider value={{ hide: () => set(false) }}>
      <div data-today={show ? "on" : "off"} className="min-h-dvh lg:flex">
        {sidebar}
        <div className="relative min-w-0 flex-1">
          <div className="mx-auto w-full max-w-[1240px] px-4 pt-4 sm:px-6 lg:px-9 lg:pt-[22px]">{topbar}</div>
          <main className="@container relative mx-auto w-full max-w-[1240px] px-4 pb-32 pt-7 sm:px-6 lg:px-9 lg:pb-24 lg:pt-8">
            {children}
          </main>
          {!show && (
            <button
              type="button"
              onClick={() => set(true)}
              title="Show Today panel"
              className="no-print fixed right-0 top-24 z-20 hidden items-center gap-1.5 rounded-l-xl border border-r-0 border-line bg-surface py-2.5 pl-3 pr-2.5 text-[13px] text-muted shadow-[var(--shadow)] transition-colors hover:text-ink xl:flex"
            >
              <CalendarDays className="size-4" strokeWidth={1.75} />
              Today
            </button>
          )}
        </div>
        {show && (
          <aside className="no-print sticky top-0 hidden h-dvh w-[320px] shrink-0 overflow-y-auto border-l border-line bg-[var(--panel)] xl:block">
            {today}
          </aside>
        )}
      </div>
    </TodayCtx.Provider>
  );
}

export function HideTodayButton() {
  const { hide } = useTodayPanel();
  return (
    <button type="button" onClick={hide} className="flex items-center gap-0.5 text-[13px] text-muted transition-colors hover:text-ink">
      Hide <ChevronRight className="size-3.5" strokeWidth={1.75} />
    </button>
  );
}
