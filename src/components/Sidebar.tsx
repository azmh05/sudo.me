"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { BrandMark } from "./Brand";
import { ThemeToggle } from "./ThemeToggle";

// The left menu: a slim column of icons (hover one to see its name).
export function Sidebar() {
  const pathname = usePathname();

  const link = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-label={label}
        className={cn(
          "group relative grid size-[42px] place-items-center rounded-xl transition-colors duration-150",
          active ? "bg-subtle text-ink shadow-[inset_0_0_0_1px_var(--line)]" : "text-muted hover:bg-subtle/70 hover:text-ink",
        )}
      >
        <Icon className="size-[19px]" strokeWidth={1.6} />
        {/* Name tooltip */}
        <span className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1 text-[13px] text-ink opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
          {label}
        </span>
      </Link>
    );
  };

  return (
    <aside className="no-print sticky top-0 z-30 hidden h-dvh w-[72px] shrink-0 flex-col items-center border-r border-line py-[18px] lg:flex">
      <Link href="/" aria-label="Dashboard" className="mb-[18px]">
        <BrandMark />
      </Link>

      <nav className="flex min-h-0 flex-1 flex-col items-center gap-1.5">
        {NAV_GROUPS.map((g, i) => (
          <div key={g.label} className="flex flex-col items-center gap-1.5">
            {i > 0 && <div className="my-1.5 h-px w-6 bg-line" />}
            {g.items.map(link)}
          </div>
        ))}
      </nav>

      <div className="flex flex-col items-center gap-1.5">
        <ThemeToggle className="size-[42px] rounded-xl px-0" />
        {link(SETTINGS_ITEM)}
        <form action={logoutAction}>
          <button type="submit" title="Lock & sign out" aria-label="Lock & sign out" className="btn-ghost size-[42px] rounded-xl px-0">
            <LogOut className="size-[18px]" strokeWidth={1.6} />
          </button>
        </form>
      </div>
    </aside>
  );
}
