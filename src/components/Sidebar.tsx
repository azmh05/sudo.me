"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronsLeft, ChevronsRight, LogOut, Search } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "@/lib/nav";
import type { AccountOption, CategoryOption } from "@/lib/types";
import { cn } from "@/lib/utils";
import { RAIL_COOKIE } from "@/lib/ui-prefs";
import { Avatar } from "./Avatar";
import { Brand, BrandMark } from "./Brand";
import { NewMenu } from "./NewMenu";
import { openSearch } from "./SearchPalette";
import { ThemeToggle } from "./ThemeToggle";

export function Sidebar({
  userName,
  photoId,
  initialRail,
  accounts,
  categories,
}: {
  userName: string;
  photoId: number | null;
  initialRail: boolean;
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  const pathname = usePathname();
  const [rail, setRail] = useState(initialRail);

  function toggleRail() {
    const next = !rail;
    setRail(next);
    document.cookie = `${RAIL_COOKIE}=${next ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
  }

  const link = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        title={rail ? label : undefined}
        className={cn(
          "flex h-9 items-center gap-3 rounded-[10px] text-[14px] transition-colors duration-150",
          rail ? "justify-center px-0" : "px-3",
          active ? "bg-surface font-medium text-ink shadow-[var(--shadow)]" : "text-muted hover:bg-subtle/70 hover:text-ink",
        )}
      >
        <Icon className="size-[18px] shrink-0" strokeWidth={1.6} />
        {!rail && <span className="truncate">{label}</span>}
      </Link>
    );
  };

  return (
    <aside
      className={cn(
        "no-print sticky top-0 z-20 hidden h-dvh shrink-0 flex-col py-5 transition-[width] duration-200 lg:flex",
        rail ? "w-[76px] px-3" : "w-[248px] px-4",
      )}
    >
      <div className={cn("mb-5", rail ? "flex justify-center" : "px-2")}>{rail ? <BrandMark /> : <Brand />}</div>

      <NewMenu accounts={accounts} categories={categories} rail={rail} />

      <button
        type="button"
        onClick={openSearch}
        title="Search (Ctrl K)"
        className={cn(
          "mt-2 flex h-10 items-center gap-2.5 rounded-xl border border-line bg-surface text-[14px] text-muted transition-colors hover:text-ink",
          rail ? "justify-center" : "px-3",
        )}
      >
        <Search className="size-[17px] shrink-0" strokeWidth={1.75} />
        {!rail && (
          <>
            Search
            <kbd className="ml-auto rounded-md border border-line px-1.5 font-sans text-[11px] font-normal">Ctrl K</kbd>
          </>
        )}
      </button>

      <nav className="-mx-1 mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto px-1">
        {NAV_GROUPS.map((g) => (
          <div key={g.label} className="mt-2 flex flex-col gap-0.5">
            {rail ? (
              <div className="mx-auto mb-1 mt-1 h-px w-6 bg-line" />
            ) : (
              <p className="px-3 pb-1 pt-1.5 text-[10.5px] font-medium uppercase tracking-[0.14em] text-muted/90">{g.label}</p>
            )}
            {g.items.map(link)}
          </div>
        ))}
      </nav>

      <div className="mt-3 flex flex-col gap-0.5 border-t border-line pt-3">
        {link(SETTINGS_ITEM)}
        <div className={cn("mt-1.5 flex items-center", rail ? "flex-col gap-1" : "gap-0.5 pl-1.5")}>
          <Link href="/profile" title="Profile" className={cn("flex min-w-0 items-center gap-2.5", !rail && "flex-1")}>
            <Avatar photoId={photoId} name={userName} className="size-8 text-[13px]" />
            {!rail && <span className="truncate text-[14px] font-medium">{userName}</span>}
          </Link>
          <ThemeToggle className="h-8 w-8 px-0" />
          <form action={logoutAction}>
            <button type="submit" title="Lock & sign out" aria-label="Lock & sign out" className="btn-ghost h-8 w-8 px-0">
              <LogOut className="size-[17px]" strokeWidth={1.6} />
            </button>
          </form>
          <button
            type="button"
            onClick={toggleRail}
            title={rail ? "Expand menu" : "Collapse menu"}
            aria-label={rail ? "Expand menu" : "Collapse menu"}
            className="btn-ghost h-8 w-8 px-0"
          >
            {rail ? <ChevronsRight className="size-[17px]" strokeWidth={1.6} /> : <ChevronsLeft className="size-[17px]" strokeWidth={1.6} />}
          </button>
        </div>
      </div>
    </aside>
  );
}
