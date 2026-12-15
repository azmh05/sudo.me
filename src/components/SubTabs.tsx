"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Underlined tabs under a page title. The first tab matches its path exactly.
export function SubTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav className="-mx-4 mb-8 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="flex gap-[26px] border-b border-line">
        {tabs.map((t, i) => {
          const active = i === 0 ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "-mb-px whitespace-nowrap border-b-[1.5px] pb-[11px] text-[13.5px] transition-colors",
                active ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
