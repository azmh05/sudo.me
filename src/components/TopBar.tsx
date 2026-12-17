"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import type { AccountOption, CategoryOption } from "@/lib/types";
import { Brand } from "./Brand";
import { NewMenu } from "./NewMenu";
import { NotificationBell } from "./NotificationBell";
import { openSearch } from "./SearchPalette";
import { MenuButton } from "./Sidebar";
import { UserMenu } from "./UserMenu";

// The bar across the top: search, notifications, "+ New" and your picture (opens Profile).
export function TopBar({
  userName,
  photoId,
  subtitle,
  accounts,
  categories,
}: {
  userName: string;
  photoId: number | null;
  subtitle?: string | null;
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  return (
    <header className="no-print relative z-30 flex items-center gap-3">
      <MenuButton />
      <Link href="/" aria-label="zak.hub, go to Dashboard" className="shrink-0 xl:hidden widgets:xl:block">
        <Brand />
      </Link>

      <button
        type="button"
        onClick={openSearch}
        title="Search (Ctrl K)"
        aria-label="Search"
        className="ml-auto flex h-9 items-center gap-[9px] rounded-[9px] bg-black/5 px-3 text-[13px] text-muted transition-colors hover:text-ink dark:bg-white/10 sm:w-[280px] sm:ml-0 widgets:rounded-full widgets:shadow-[var(--card-shadow)] widgets:[background:var(--card-bg)] widgets:backdrop-blur-2xl widgets:sm:ml-auto"
      >
        <Search className="size-[17px] shrink-0" strokeWidth={1.6} />
        <span className="hidden sm:inline">Search…</span>
        <kbd className="ml-auto hidden font-sans text-[11px] font-normal sm:inline">Ctrl K</kbd>
      </button>

      <div className="flex shrink-0 items-center gap-3 sm:ml-auto">
        <NotificationBell />
        <NewMenu accounts={accounts} categories={categories} />
        <UserMenu userName={userName} photoId={photoId} subtitle={subtitle} />
      </div>
    </header>
  );
}
