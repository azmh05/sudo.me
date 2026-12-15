"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Lock, Settings, UserRound } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { Avatar } from "./Avatar";

// Your picture in the top bar. Click it for Profile, Settings and Lock now.
export function UserMenu({ userName, photoId, subtitle }: { userName: string; photoId: number | null; subtitle?: string | null }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const item = "flex h-[34px] w-full items-center gap-[11px] rounded-lg px-2.5 text-[13.5px] text-muted transition-colors hover:bg-subtle hover:text-ink";
  const pic = "size-8 bg-[linear-gradient(135deg,#f0a875,#c06c84)] text-[12px] text-[#1a120c]";

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label="Your profile and settings" aria-expanded={open} className="block rounded-full">
        <Avatar photoId={photoId} name={userName} className={pic} />
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[230px] rounded-xl border border-line bg-surface p-1.5 shadow-[var(--pop-shadow)]">
          <div className="flex items-center gap-2.5 p-2.5">
            <Avatar photoId={photoId} name={userName} className={pic} />
            <div className="min-w-0">
              <p className="truncate text-[14px]">{userName}</p>
              {subtitle && <p className="truncate text-[12.5px] text-faint">{subtitle}</p>}
            </div>
          </div>
          <div className="my-1 h-px bg-line" />
          <Link href="/profile" className={item}>
            <UserRound className="size-[17px]" strokeWidth={1.6} /> Profile
          </Link>
          <Link href="/settings" className={item}>
            <Settings className="size-[17px]" strokeWidth={1.6} /> Settings
          </Link>
          <form action={logoutAction}>
            <button type="submit" className={item}>
              <Lock className="size-[17px]" strokeWidth={1.6} /> Lock now
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
