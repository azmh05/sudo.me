"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";

// The left menu: page names in small groups (Money, Life, Me), Settings at the bottom.
export function Sidebar() {
  const pathname = usePathname();

  const link = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        className={cn(
          "flex h-[34px] items-center gap-[11px] rounded-lg px-2.5 text-[13.5px] transition-colors duration-150",
          active ? "bg-subtle text-ink" : "text-muted hover:bg-subtle/60 hover:text-ink",
        )}
      >
        <Icon className="size-[17px] shrink-0" strokeWidth={1.6} />
        {label}
      </Link>
    );
  };

  return (
    <aside className="no-print sticky top-0 z-30 hidden h-dvh w-[232px] shrink-0 flex-col border-r border-line bg-side px-4 py-[26px] lg:flex">
      <Link href="/" aria-label="zak.hub, go to Dashboard" className="mb-7 px-2.5">
        <Brand />
      </Link>

      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {NAV_GROUPS.map((g, i) => (
          <div key={g.label} className="flex flex-col gap-0.5">
            {i > 0 && <p className="mb-1.5 mt-[18px] px-2.5 text-[11px] uppercase tracking-[0.1em] text-faint">{g.label}</p>}
            {g.items.map(link)}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-0.5">{link(SETTINGS_ITEM)}</div>
    </aside>
  );
}
