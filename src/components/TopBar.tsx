"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import type { AccountOption, CategoryOption } from "@/lib/types";
import { Avatar } from "./Avatar";
import { Brand } from "./Brand";
import { NewMenu } from "./NewMenu";
import { openSearch } from "./SearchPalette";

// The bar across the top: name, search, "+ New" and your picture.
export function TopBar({
  userName,
  photoId,
  accounts,
  categories,
}: {
  userName: string;
  photoId: number | null;
  accounts: AccountOption[];
  categories: CategoryOption[];
}) {
  return (
    <header className="no-print relative z-30 flex items-center gap-3 sm:gap-4">
      <Link href="/" aria-label="zak.hub, go to Dashboard" className="shrink-0 lg:mr-2">
        <Brand />
      </Link>

      <button
        type="button"
        onClick={openSearch}
        title="Search (Ctrl K)"
        aria-label="Search"
        className="ml-auto flex h-[42px] items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-[14px] text-muted transition-colors hover:text-ink sm:ml-0 sm:w-full sm:max-w-[520px] sm:px-3.5"
      >
        <Search className="size-[17px] shrink-0" strokeWidth={1.75} />
        <span className="hidden sm:inline">Search or jump to anything…</span>
        <kbd className="ml-auto hidden rounded-md border border-line px-1.5 font-sans text-[11.5px] font-normal sm:inline">Ctrl K</kbd>
      </button>

      <div className="flex shrink-0 items-center gap-3 sm:ml-auto">
        <NewMenu accounts={accounts} categories={categories} />
        <Link href="/profile" title="Profile" aria-label="Profile">
          <Avatar photoId={photoId} name={userName} className="size-[38px] bg-[linear-gradient(135deg,#f0a875,#c06c84)] text-[14px] text-[#1a120c]" />
        </Link>
      </div>
    </header>
  );
}
