"use client";

import { usePathname } from "next/navigation";
import { currentNav } from "@/lib/nav";

// The coloured app icon next to a page title. Only shown in the Widgets layout.
export function PageTile() {
  const nav = currentNav(usePathname());
  if (!nav) return null;
  const Icon = nav.icon;
  return (
    <span aria-hidden className="hidden size-[52px] shrink-0 place-items-center rounded-[14px] text-white shadow-[0_6px_16px_rgb(0_0_0/0.12)] widgets:grid" style={{ background: nav.color }}>
      <Icon className="size-[26px]" strokeWidth={1.9} />
    </span>
  );
}
