"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";

// The Widgets layout's menu: coloured app icons in a frosted dock at the bottom, like an iPad.
export function Dock() {
  const pathname = usePathname();
  const app = ({ href, label, icon: Icon, color }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        title={label}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className="group relative grid size-11 shrink-0 place-items-center rounded-[12px] text-white transition-transform duration-150 hover:-translate-y-1 hover:scale-110 lg:size-[54px] lg:rounded-[14px]"
        style={{ background: color }}
      >
        <Icon className="size-[22px] lg:size-[26px]" strokeWidth={1.9} />
        <span className="pointer-events-none absolute -top-9 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[12px] font-medium text-bg opacity-0 transition-opacity group-hover:opacity-100">
          {label}
        </span>
        <span className={cn("absolute -bottom-[7px] size-[5px] rounded-full bg-ink", !active && "hidden")} />
      </Link>
    );
  };
  return (
    <nav
      aria-label="Pages"
      className="no-print fixed bottom-4 left-1/2 z-40 hidden -translate-x-1/2 items-center gap-2 rounded-[24px] p-2 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.5),0_20px_40px_rgb(0_0_0/0.14)] backdrop-blur-2xl [background:var(--card-bg)] lg:gap-3 lg:rounded-[28px] lg:p-2.5 widgets:sm:flex"
    >
      {NAV_GROUPS.flatMap((g) => g.items).map(app)}
      <span aria-hidden className="mx-0.5 h-9 w-px bg-line" />
      {app(SETTINGS_ITEM)}
    </nav>
  );
}
