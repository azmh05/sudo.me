"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Bell, ChevronLeft, ChevronRight, HardDriveDownload, History, LampFloor, Lock, Palette, Search, type LucideIcon } from "lucide-react";
import { formatDay, formatTime, todayISO } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { useLayoutMode } from "../LayoutMode";
import { DetailHead, Tile } from "../panes/parts";
import { Widget } from "../panes/PanesPage";
import { LampLoginToggle, LayoutPicker, ThemePicker } from "../ThemeToggle";

const PAGES: { href: string; title: string; sub: string; find: string; icon: LucideIcon; color: string }[] = [
  { href: "/settings/appearance", title: "Appearance", sub: "Layout, theme and login screen", find: "mac widgets dark light lamp", icon: Palette, color: "#5856d6" },
  { href: "/settings/security", title: "Security", sub: "Password, auto-lock and sign-ins", find: "login history devices sign out", icon: Lock, color: "#007aff" },
  { href: "/settings/notifications", title: "Notifications", sub: "What to remind you about, and when", find: "bell reminders devices summary", icon: Bell, color: "#ff3b30" },
  { href: "/settings/data", title: "Export & backups", sub: "Keep a safe copy of your data", find: "excel pdf report restore download", icon: HardDriveDownload, color: "#34c759" },
  { href: "/settings/activity", title: "Activity", sub: "Everything you added or changed", find: "history log changes", icon: History, color: "#8e8e93" },
];

type Props = {
  lastBackup: string | null;
  lockMinutes: number;
  notify: { on: number; of: number; from: string };
  children: React.ReactNode;
};

// Settings. Mac: the list on the left, the page on the right. Widgets: a widget grid, and each page on its own.
export function SettingsFrame({ lastBackup, lockMinutes, notify, children }: Props) {
  const mode = useLayoutMode();
  const path = usePathname();
  const [q, setQ] = useState("");
  const home = path === "/settings"; // Mac shows Appearance here
  const page = PAGES.find((p) => path.startsWith(p.href)) ?? PAGES[0];
  const term = q.trim().toLowerCase();
  const shown = PAGES.filter((p) => `${p.title} ${p.sub} ${p.find}`.toLowerCase().includes(term));

  const rows = shown.map((p) => {
    const on = mode === "mac" && p === page;
    return (
      <Link key={p.href} href={p.href} data-on={on || undefined} aria-current={on ? "page" : undefined} className="group flex min-w-0 items-center gap-[11px] rounded-[9px] p-2 transition-colors hover:bg-fill data-[on]:bg-accent data-[on]:text-white widgets:rounded-[14px] widgets:px-2.5">
        <Tile icon={p.icon} color={p.color} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{p.title}</span>
          <span className="block truncate text-[12.5px] text-muted group-data-[on]:text-white/85">{p.sub}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted group-data-[on]:text-white" />
      </Link>
    );
  });
  const head = <DetailHead icon={page.icon} color={page.color} title={page.title} sub={page.sub} />;

  if (mode === "widgets") {
    if (!home) {
      return (
        <div className="mx-auto max-w-[720px] text-[14px] leading-[1.4]">
          <Link href="/settings" className="btn mb-4 mt-2 h-[34px] rounded-full bg-fill !px-3 text-[13.5px]"><ChevronLeft className="size-4" /> Settings</Link>
          {head}
          <div className="@container mt-5">{children}</div>
        </div>
      );
    }
    const backup = lastBackup ? new Date(lastBackup) : null;
    return (
      <div className="text-[14px] leading-[1.4]">
        <h1 className="mb-5 mt-2 text-[34px] font-bold leading-[1.1] tracking-[-0.03em]">Settings</h1>
        <div className="widget-grid">
          <Widget wide tall icon={Palette} title="Layout" color="var(--violet)">
            <LayoutPicker />
            <div className="mt-4 flex items-center justify-between border-t border-line pt-4 font-medium">Theme <ThemePicker /></div>
          </Widget>
          <Fact icon={HardDriveDownload} title="Backup" color="var(--positive)" href="/settings/data" value={backup ? formatDay(todayISO(backup)) : "None yet"} hint={backup ? `${new Intl.DateTimeFormat("en-MY", { hour: "numeric", minute: "2-digit", hour12: true }).format(backup)} · made every day` : "Made once a day"} />
          <Fact icon={Lock} title="Auto-lock" color="var(--accent)" href="/settings/security" value={lockMinutes ? `${lockMinutes} minutes` : "Off"} hint={lockMinutes ? "without use" : "The Hub stays open"} />
          <Widget icon={LampFloor} title="Lamp login" color="var(--warning)">
            <p className="mb-3.5 mt-3.5 text-muted">Pull the cord to show the password box</p>
            <LampLoginToggle />
          </Widget>
          <Fact icon={Bell} title="Notifications" color="var(--negative)" href="/settings/notifications" value={`${notify.on} of ${notify.of} on`} hint={`Mornings from ${formatTime(notify.from)}`} />
        </div>
        <div className="card mt-6 grid grid-cols-1 gap-0.5 p-2 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-3">{rows}</div>
      </div>
    );
  }

  return (
    <div data-panes className="flex min-h-0 flex-1 flex-col text-[14px] leading-[1.4]">
      <header className="shrink-0 border-b border-line px-[18px] py-[15px]">
        <h1 className="text-[19px] font-bold tracking-[-0.02em]">Settings</h1>
      </header>
      <div data-two className="panes min-h-0 flex-1">
        <nav aria-label="Settings pages" className={cn("pane-list", !home && "@max-[559px]:hidden")}>
          <label className="mx-3 mb-2 mt-3.5 flex h-[34px] shrink-0 items-center gap-2 rounded-[9px] bg-fill px-[11px] text-faint">
            <Search className="size-4 shrink-0" strokeWidth={2} />
            <input value={q} onChange={(e) => setQ(e.target.value)} type="search" autoComplete="off" placeholder="Search settings" aria-label="Search settings" className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted" />
          </label>
          <div className="pane-scroll flex-1 px-2 pb-3">{rows.length ? rows : <p className="px-4 py-8 text-center text-muted">Nothing matches.</p>}</div>
        </nav>
        <div className={cn("pane-scroll px-[18px] py-5 @min-[900px]:px-[30px] @min-[900px]:py-[26px]", home && "@max-[559px]:hidden")}>
          <div className="mx-auto max-w-[600px]">
            <Link href="/settings" className="btn mb-3.5 h-[34px] bg-fill !px-3 text-[13.5px] @min-[560px]:hidden"><ChevronLeft className="size-4" /> Settings</Link>
            {head}
            <div className="@container mt-4">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Fact({ value, hint, ...w }: { icon: LucideIcon; title: string; color: string; href: string; value: string; hint: string }) {
  return (
    <Widget {...w}>
      <p className="mt-6 text-[21px] font-bold tracking-[-0.02em]">{value}</p>
      <p className="text-muted">{hint}</p>
    </Widget>
  );
}
