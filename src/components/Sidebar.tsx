"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Menu, X } from "lucide-react";
import { NAV_GROUPS, SETTINGS_ITEM, isActive, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";

// The Mac layout's left menu: page names in small groups (Money, Life, Me), Settings at the bottom.
// It shows only in a wide window; in a smaller one it hides, and the ☰ button opens it (MenuButton).
export function Sidebar() {
  return (
    <aside
      id="sidebar"
      className="no-print sticky top-0 z-30 hidden h-dvh w-[224px] shrink-0 flex-col border-r border-line bg-[var(--side)] px-3 py-4 backdrop-blur-2xl xl:flex widgets:!hidden"
    >
      <SidebarBody />
    </aside>
  );
}

function SidebarBody({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();

  const link = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-[30px] items-center gap-[10px] rounded-[8px] px-2.5 text-[13.5px] transition-colors duration-150",
          active ? "bg-accent text-white" : "text-ink hover:bg-black/5 dark:hover:bg-white/10",
        )}
      >
        <Icon className={cn("size-[17px] shrink-0", active ? "text-white" : "text-accent")} strokeWidth={1.8} />
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <>
      {/* Window buttons, for the Mac look only (in the pop-out menu, the red one closes it) */}
      <div className="mb-4 flex gap-[7px] px-2">
        {onClose ? (
          <button type="button" onClick={onClose} aria-label="Close menu" className="group grid size-3 place-items-center rounded-full bg-[#ff5f57]">
            <X className="size-2 text-black/60 opacity-0 group-hover:opacity-100" strokeWidth={3} />
          </button>
        ) : (
          <i aria-hidden className="size-3 rounded-full bg-[#ff5f57]" />
        )}
        <i aria-hidden className="size-3 rounded-full bg-[#febc2e]" />
        <i aria-hidden className="size-3 rounded-full bg-[#28c840]" />
      </div>
      <Link href="/" aria-label="zak.hub, go to Dashboard" className="mb-4 block px-2.5">
        <Brand />
      </Link>

      <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {NAV_GROUPS.map((g, i) => (
          <div key={g.label} className="flex flex-col gap-0.5">
            {i > 0 && <p className="mb-1 mt-4 px-2.5 text-[11px] font-semibold text-muted">{g.label}</p>}
            {g.items.map(link)}
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-0.5">{link(SETTINGS_ITEM)}</div>
    </>
  );
}

// ☰ button at the top left (Mac layout, smaller window): opens the menu over the page.
export function MenuButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="hidden size-9 shrink-0 place-items-center rounded-[9px] text-ink transition-colors hover:bg-black/5 dark:hover:bg-white/10 sm:grid xl:hidden widgets:!hidden"
      >
        <Menu className="size-5" strokeWidth={1.8} />
      </button>
      {/* Drawn straight into <body>: inside the window, the top bar's blur would squeeze the menu into the bar */}
      {mounted &&
        createPortal(
          <div
            className={cn("fixed inset-0 z-[60] transition-opacity duration-200 xl:hidden", open ? "opacity-100" : "pointer-events-none opacity-0")}
            aria-hidden={!open}
          >
            <div className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
            <aside
              className={cn(
                "pop absolute bottom-3 left-3 top-3 flex w-[240px] flex-col !rounded-[14px] px-3 py-4 transition-transform duration-200 ease-out",
                open ? "translate-x-0" : "-translate-x-[110%]",
              )}
            >
              <SidebarBody onClose={() => setOpen(false)} />
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}
