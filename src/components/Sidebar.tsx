"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Brand, BrandMark } from "./Brand";

// The Mac layout's left menu: page names in small groups (Money, Life, Me), Settings at the bottom.
// In a narrow window it shrinks to icons only.
export function Sidebar() {
  const pathname = usePathname();

  const link = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        title={label}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-[34px] items-center justify-center gap-[10px] rounded-[8px] text-[13.5px] transition-colors duration-150 lg:h-[30px] lg:justify-start lg:px-2.5",
          active ? "bg-accent text-white" : "text-ink hover:bg-black/5 dark:hover:bg-white/10",
        )}
      >
        <Icon className={cn("size-[18px] shrink-0 lg:size-[17px]", active ? "text-white" : "text-accent")} strokeWidth={1.8} />
        <span className="hidden lg:inline">{label}</span>
      </Link>
    );
  };

  return (
    <aside
      id="sidebar"
      className="no-print sticky top-0 z-30 hidden h-dvh w-[64px] shrink-0 flex-col border-r border-line bg-[var(--side)] px-2.5 py-4 backdrop-blur-2xl sm:flex lg:w-[224px] lg:px-3 widgets:!hidden"
    >
      {/* Window buttons, for the Mac look only */}
      <div aria-hidden className="mb-4 flex justify-center gap-[7px] lg:justify-start lg:px-2">
        <i className="size-[11px] rounded-full bg-[#ff5f57] lg:size-3" />
        <i className="size-[11px] rounded-full bg-[#febc2e] lg:size-3" />
        <i className="size-[11px] rounded-full bg-[#28c840] lg:size-3" />
      </div>
      <Link href="/" aria-label="zak.hub, go to Dashboard" className="mb-4 flex justify-center lg:block lg:px-2.5">
        <span className="hidden lg:inline"><Brand /></span>
        <span className="lg:hidden"><BrandMark /></span>
      </Link>

      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {NAV_GROUPS.map((g, i) => (
          <div key={g.label} className="flex flex-col gap-0.5">
            {i > 0 && (
              <>
                <p className="mb-1 mt-4 hidden px-2.5 text-[11px] font-semibold text-muted lg:block">{g.label}</p>
                <span aria-hidden className="mx-auto my-2.5 h-px w-6 bg-line lg:hidden" />
              </>
            )}
            {g.items.map(link)}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-0.5">{link(SETTINGS_ITEM)}</div>
    </aside>
  );
}
