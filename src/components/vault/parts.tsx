"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Briefcase, CreditCard, Globe, GraduationCap, HeartPulse, IdCard, KeyRound, Landmark, Mail, ShoppingBag, Smartphone, Star, StickyNote, Wifi,
  type LucideIcon,
} from "lucide-react";
import { wifiQr, type VaultItemRow } from "@/app/actions/vault";
import type { VaultKind } from "@/lib/vault-items";
import { STRENGTH_LABEL, type Strength } from "@/lib/vault-password";
import { findLogo, isPicture } from "@/lib/vault-logos";
import { cn } from "@/lib/utils";

/** Category icons and the colour each one gets. */
export const ICONS: Record<string, { icon: LucideIcon; color: string }> = {
  "key-round": { icon: KeyRound, color: "#8e8e93" },
  landmark: { icon: Landmark, color: "#34c759" },
  mail: { icon: Mail, color: "#007aff" },
  smartphone: { icon: Smartphone, color: "#ff2d55" },
  briefcase: { icon: Briefcase, color: "#ff9500" },
  wifi: { icon: Wifi, color: "#30b0c7" },
  "id-card": { icon: IdCard, color: "#af52de" },
  "credit-card": { icon: CreditCard, color: "#4453c9" },
  "shopping-bag": { icon: ShoppingBag, color: "#ff6482" },
  "graduation-cap": { icon: GraduationCap, color: "#5856d6" },
  "heart-pulse": { icon: HeartPulse, color: "#ff3b30" },
  globe: { icon: Globe, color: "#32ade6" },
};
export const iconOf = (name?: string) => ICONS[name ?? ""] ?? ICONS["key-round"];

export const KINDS: { id: VaultKind; name: string; icon: LucideIcon; color: string }[] = [
  { id: "login", name: "Login", icon: KeyRound, color: "#5856d6" },
  { id: "card", name: "Bank card", icon: CreditCard, color: "#4453c9" },
  { id: "wifi", name: "Wi-Fi", icon: Wifi, color: "#30b0c7" },
  { id: "id", name: "ID", icon: IdCard, color: "#af52de" },
  { id: "note", name: "Note", icon: StickyNote, color: "#ff9f0a" },
];
export const kindOf = (k: VaultKind) => KINDS.find((x) => x.id === k) ?? KINDS[0];

// A login's square shows its first letter, in a colour close to the app's own when we know it.
const KNOWN: [RegExp, string][] = [
  [/google|gmail|youtube/i, "#ea4335"], [/instagram/i, "#d6249f"], [/facebook|messenger/i, "#1877f2"], [/whatsapp/i, "#25a35a"],
  [/shopee/i, "#ee4d2d"], [/lazada/i, "#1a2a9c"], [/netflix/i, "#b9090b"], [/spotify/i, "#1a9e4b"], [/tiktok|github|^x$|apple/i, "#24292f"],
  [/maybank/i, "#e0a800"], [/cimb/i, "#b3131b"], [/outlook|microsoft|hotmail/i, "#0a84ff"], [/canva/i, "#00a5b4"], [/telegram/i, "#2a9fd8"], [/grab/i, "#0a9f4a"],
];
const PALETTE = ["#5856d6", "#0a84ff", "#e0568a", "#2f9e73", "#d9772b", "#8b5cf6", "#1d8fa3", "#c2410c", "#4b5563"];
function loginColor(name: string) {
  const known = KNOWN.find(([re]) => re.test(name));
  if (known) return known[1];
  let h = 0;
  for (const c of name.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

export type TileItem = { name: string; kind: VaultKind; website?: string; logo?: string; accounts?: { username: string }[] };

/** The logo an item gets by itself. Only logins and bank cards belong to a brand. */
export const autoLogo = (i: TileItem) => (i.kind === "login" || i.kind === "card" ? findLogo({ name: i.name, website: i.website, username: i.accounts?.[0]?.username }) : null);

/** An item's square: its own picture, else the brand's logo, else a letter or the icon of its kind. */
export function Tile({ item, size }: { item: TileItem; size: number }) {
  const { name, kind, logo } = item;
  const auto = logo ? null : autoLogo(item);
  const src = isPicture(logo) ? logo : auto && `/logos/${auto.id}.svg`;
  if (src)
    return (
      <span aria-hidden className="v-tile logo" style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" draggable={false} />
      </span>
    );
  const k = kindOf(kind);
  const Icon = k.icon;
  return (
    <span aria-hidden className="v-tile" style={{ width: size, height: size, fontSize: size * 0.44, backgroundColor: kind === "login" ? loginColor(name) : k.color }}>
      {kind === "login" ? ([...name.trim()][0] ?? "?").toUpperCase() : <Icon strokeWidth={1.9} />}
    </span>
  );
}

/** The grey line under an item's name. */
export function subtitle(i: VaultItemRow) {
  if (i.kind === "login" && i.accounts.length > 1) return `${i.accounts.length} accounts`;
  if (i.kind === "card") return i.last4 ? `•••• ${i.last4}` : "Bank card";
  if (i.kind === "note") return "Private note";
  if (i.kind === "id") return "ID";
  const a = i.accounts[0];
  if (i.kind === "wifi") return a?.fields.find((f) => !f.secret && f.value)?.value || "Wi-Fi";
  return a?.username || i.website || "Login";
}

export function ItemButton({ item, on, sub, onClick, star = true }: { item: VaultItemRow; on?: boolean; sub?: string; onClick: () => void; star?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-current={on || undefined} className={cn("v-li", on && "on")}>
      <Tile item={item} size={36} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{item.name}</span>
        <span className="sub truncate">{sub ?? subtitle(item)}</span>
      </span>
      {star && item.pinned && <Star className="star" aria-label="Pinned" />}
    </button>
  );
}

export function timeAgo(iso: string) {
  const min = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} hour${h === 1 ? "" : "s"} ago`;
  const d = Math.floor(h / 24);
  if (d < 60) return d === 1 ? "Yesterday" : `${d} days ago`;
  return d > 365 ? "Over a year ago" : `${Math.round(d / 30)} months ago`;
}

export const STRENGTH_COLOR: Record<Strength, string> = { 1: "var(--negative)", 2: "var(--warning)", 3: "var(--positive)", 4: "var(--positive)" };
export function StrengthLabel({ value }: { value: Strength }) {
  return <span className="shrink-0 text-[12.5px] font-semibold" style={{ color: STRENGTH_COLOR[value] }}>{STRENGTH_LABEL[value]}</span>;
}
export function Meter({ value }: { value: Strength }) {
  return (
    <span aria-hidden className="v-meter">
      {[1, 2, 3, 4].map((n) => <i key={n} style={n <= value ? { background: STRENGTH_COLOR[value] } : undefined} />)}
    </span>
  );
}

/** Numbers in blue and symbols in orange, so 1 and l or 0 and O are easy to tell apart. */
export function Secret({ text }: { text: string }) {
  return <span className="v-mono">{[...text].map((c, i) => (/\d/.test(c) ? <i key={i}>{c}</i> : /\p{L}|\s/u.test(c) ? c : <u key={i}>{c}</u>))}</span>;
}

export function Ring({ good, total, size, width, font }: { good: number; total: number; size: number; width: number; font: number }) {
  const r = (size - width) / 2;
  const len = 2 * Math.PI * r;
  return (
    <span className="v-ring" style={{ width: size, height: size, fontSize: font }}>
      <svg width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--v-fill)" strokeWidth={width} />
        {good > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#34c759" strokeWidth={width} strokeLinecap="round" strokeDasharray={`${(len * good) / total} ${len}`} />}
      </svg>
      <span>{good}/{total}</span>
    </span>
  );
}

/** The bank card picture. The number is only passed in while it's shown. */
export function BankCard({ item, number }: { item: VaultItemRow; number?: string }) {
  const field = (re: RegExp) => item.accounts[0]?.fields.find((f) => !f.secret && re.test(f.label))?.value;
  return (
    <span className="v-card">
      <span className="truncate font-semibold">{item.name}</span>
      <span className="chip" />
      <span className="n">{number ? number.replace(/\s/g, "").replace(/(.{4})(?=.)/g, "$1 ") : `•••• ${item.last4 ?? "••••"}`}</span>
      <span className="flex gap-3 text-[12.5px]">
        <span className="truncate uppercase">{field(/name|holder/i)}</span>
        <span className="ml-auto tabular-nums">{field(/expir/i)}</span>
      </span>
    </span>
  );
}

export function WifiQr({ item, size, onLocked }: { item: VaultItemRow; size: number; onLocked: () => void }) {
  const [rows, setRows] = useState<string[] | null>(null);
  const [error, setError] = useState<string>();
  useEffect(() => {
    let live = true;
    void wifiQr(item.id).then((r) => {
      if (!live) return;
      if (r.locked) onLocked();
      else if (r.rows) setRows(r.rows);
      else setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [item.id, item.updatedAt, onLocked]);
  if (error) return <span className="text-[12.5px] text-muted">{error}</span>;
  const n = rows?.length ?? 1;
  const path = rows?.flatMap((row, y) => [...row].map((c, x) => (c === "1" ? `M${x} ${y}h1v1h-1z` : ""))).join("");
  return (
    <span className="v-qr" style={{ width: size, height: size, padding: size * 0.075 }}>
      {path && (
        <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label={`QR code to join ${item.name}`} shapeRendering="crispEdges">
          <path d={path} fill="#000" />
        </svg>
      )}
    </span>
  );
}

/** A pop-up on top of the page. Closes with Esc or a click outside. `away` hides it but keeps what is typed in it. */
export function Sheet({ onClose, label, className, away = false, children }: { onClose: () => void; label: string; className?: string; away?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const downOutside = useRef(false);
  useEffect(() => {
    if (away) ref.current?.close();
    else if (!ref.current?.open) ref.current?.showModal();
  }, [away]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => (downOutside.current = e.target === ref.current && isOutside(e, ref.current))}
      onClick={(e) => e.target === ref.current && downOutside.current && isOutside(e, ref.current) && onClose()}
      className={cn("v-sheet", className)}
    >
      {children}
    </dialog>
  );
}
function isOutside(e: React.MouseEvent, el: HTMLElement) {
  const b = el.getBoundingClientRect();
  return e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom;
}

/** Which layout is on (Settings → Appearance). Follows a change straight away. */
export function useLayout(): "mac" | "widgets" {
  return useSyncExternalStore(
    (cb) => {
      const o = new MutationObserver(cb);
      o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-ui"] });
      return () => o.disconnect();
    },
    () => (document.documentElement.dataset.ui === "widgets" ? "widgets" : "mac"),
    () => "mac",
  );
}
