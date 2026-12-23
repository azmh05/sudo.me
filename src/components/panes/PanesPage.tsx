"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ChevronLeft, Search, type LucideIcon } from "lucide-react";
import { ScrollRow } from "../ScrollRow";
import { cn } from "@/lib/utils";
import { useLayoutMode } from "../LayoutMode";
import { SoftButton, Tile } from "./parts";

// The page frame shared by Finance, Goals, Planner, Health, Maintenance, Records, Music, Profile and Settings.
// Mac: three panes (views | list | details). Widgets: a widget grid, chips and all items; an item opens in a sheet.

/** One entry in the left pane (Mac) or one chip (Widgets). */
export type PaneView = {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;
  /** Number (or text) on the right. Leave out to count the items in this view. */
  count?: React.ReactNode;
  /** Own page address. Without it, the view lives in ?view= on this page. */
  href?: string;
  /** Runs instead of switching view, e.g. a music search. */
  onSelect?: () => void;
  /** Fills the space next to the left pane, instead of a list and details. */
  wide?: React.ReactNode;
  hideInWidgets?: boolean;
  /** Shown above and below the list. */
  above?: React.ReactNode;
  below?: React.ReactNode;
  empty?: string;
};

export type PaneItem = {
  id: string;
  title: string;
  sub?: React.ReactNode;
  /** Extra words the search box should find. */
  find?: string;
  icon?: LucideIcon;
  color?: string;
  art?: string | null;
  /** Replaces the icon, e.g. a task's tick box. */
  lead?: React.ReactNode;
  right?: React.ReactNode;
  views: string[];
  /** Heading above the item. A function when it differs per view. */
  group?: string | ((view: string) => string | undefined);
  struck?: boolean;
  detail: () => React.ReactNode;
};

type Props = {
  title: string;
  status?: React.ReactNode;
  actions?: React.ReactNode;
  find?: string;
  onFindEnter?: (text: string) => void;
  tiles: PaneView[];
  groups?: { title: string; views: PaneView[] }[];
  /** Top and bottom of the left pane (Mac). */
  side?: React.ReactNode;
  foot?: React.ReactNode;
  items: PaneItem[];
  /** The view this page opens with. */
  view: string;
  widgetsView?: string;
  widgets: React.ReactNode;
  /** Takes over the space beside the left pane until another view is picked, e.g. an album. */
  override?: React.ReactNode;
  onLeaveOverride?: () => void;
  /** Address of the views that have no `href`. Defaults to this page. */
  base?: string;
  /** Item to start with, when the address names one in another way than ?item=. */
  openItem?: string;
  /** Settings: list and details only. */
  twoPanes?: boolean;
};

const OpenItem = createContext<{ open: (id: string) => void; items: PaneItem[] }>({ open: () => {}, items: [] });
export const useOpenItem = () => useContext(OpenItem).open;

const FOOT_ROW = "flex h-8 w-full items-center gap-[9px] rounded-[7px] px-[9px] text-left text-[13.5px] text-muted transition-colors hover:bg-fill hover:text-ink [&_svg]:size-4 [&_svg]:text-faint";
export function FootButton({ icon: Icon, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon }) {
  return <button type="button" {...p} className={FOOT_ROW}><Icon strokeWidth={1.9} /> {children}</button>;
}
export function FootLink({ icon: Icon, children, href, download }: { icon: LucideIcon; children: React.ReactNode; href: string; download?: boolean }) {
  const inner = <><Icon strokeWidth={1.9} /> {children}</>;
  return download ? <a href={href} className={FOOT_ROW}>{inner}</a> : <Link href={href} className={FOOT_ROW}>{inner}</Link>;
}

export function PanesPage(p: Props) {
  const mode = useLayoutMode();
  const path = usePathname();
  const params = useSearchParams();
  // Links such as /goals?item=12 open that item, also when you're already on the page.
  const asked = params.get("item") ?? p.openItem ?? null;
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState(asked);
  const [showDetail, setShowDetail] = useState(asked !== null); // one-column screens: list or details
  const [sheet, setSheet] = useState(asked);

  useEffect(() => {
    if (!asked) return;
    setPicked(asked);
    setSheet(asked);
    setShowDetail(true);
  }, [asked]);

  const base = p.base ?? path;
  const views = [...p.tiles, ...(p.groups ?? []).flatMap((g) => g.views)];
  const askedView = params.get("view");
  const fallback = mode === "widgets" ? p.widgetsView ?? p.view : p.view;
  const viewId = askedView && views.some((v) => v.id === askedView && !v.href) ? askedView : fallback;
  const view = views.find((v) => v.id === viewId);
  const term = q.trim().toLowerCase();
  const inView = (id: string) => p.items.filter((i) => i.views.includes(id));
  let list = term
    ? p.items.filter((i) => `${i.title} ${typeof i.sub === "string" ? i.sub : ""} ${i.find ?? ""}`.toLowerCase().includes(term))
    : inView(viewId);
  // An item opened by a link is shown even if it sits in another view.
  const linked = !term && picked && picked === asked ? p.items.find((i) => i.id === picked) : undefined;
  if (linked && !list.includes(linked)) list = [linked, ...list];
  const wide = p.override ?? (term ? undefined : view?.wide);
  const selected = list.find((i) => i.id === picked) ?? list[0];
  const sheetItem = p.items.find((i) => i.id === sheet);

  const leaveView = useCallback(() => {
    setQ("");
    setShowDetail(false);
    setPicked(null);
    p.onLeaveOverride?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.onLeaveOverride]);

  const closeSheet = useCallback(() => {
    setSheet(null);
    const url = new URL(window.location.href);
    if (!url.searchParams.has("item")) return;
    url.searchParams.delete("item");
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  }, []);

  // A page opened from inside the pop-up (like an artist) takes its place.
  const overridden = !!p.override;
  useEffect(() => {
    if (overridden) closeSheet();
  }, [overridden, closeSheet]);

  const open = useCallback((id: string) => {
    setPicked(id);
    setSheet(id);
    setShowDetail(true);
  }, []);

  const viewLink = (v: PaneView, className: string, children: React.ReactNode, style?: React.CSSProperties) => {
    const on = v.id === viewId && !term && !p.override;
    const shared = { className, style, "data-on": on || undefined, "aria-current": on ? ("page" as const) : undefined };
    if (v.onSelect) return <button key={v.id} type="button" {...shared} onClick={() => { leaveView(); v.onSelect!(); }}>{children}</button>;
    const href = v.href ?? `${base}?view=${encodeURIComponent(v.id)}`;
    return (
      <Link
        key={v.id}
        href={href}
        scroll={false}
        {...shared}
        onClick={(e) => {
          leaveView();
          // Same page: only the address changes, so there's no trip to the server.
          if (!v.href && path === base && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
            e.preventDefault();
            window.history.pushState(null, "", href);
          }
        }}
      >
        {children}
      </Link>
    );
  };

  const searchBox = p.find && (
    <label className="flex h-[34px] shrink-0 items-center gap-2 rounded-[9px] bg-fill px-[11px] text-faint widgets:rounded-full">
      <Search className="size-4 shrink-0" strokeWidth={2} />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          p.onLeaveOverride?.();
        }}
        onKeyDown={(e) => e.key === "Enter" && q.trim() && p.onFindEnter?.(q.trim())}
        type="search"
        autoComplete="off"
        placeholder={p.find}
        aria-label={p.find}
        className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-muted"
      />
    </label>
  );

  const rows = (selectable: boolean) => {
    if (!list.length) return <p className="col-span-full px-4 py-8 text-center text-muted">{term ? "Nothing matches." : view?.empty ?? "Nothing here yet."}</p>;
    let group: string | undefined;
    return list.map((i) => {
      const own = typeof i.group === "function" ? i.group(viewId) : i.group;
      const head = !term && own && own !== group ? <h3 key={`g-${own}`} className="col-span-full px-[9px] pb-1 pt-3 text-[12px] font-semibold text-muted">{own}</h3> : null;
      group = own ?? group;
      return [head, <Row key={i.id} item={i} on={selectable && i.id === selected?.id} onClick={() => open(i.id)} />];
    });
  };

  const header = (
    <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-line px-[18px] py-3 mac:border-b widgets:mb-5 widgets:mt-2 widgets:p-0">
      <h1 className="text-[19px] font-bold tracking-[-0.02em] widgets:text-[34px] widgets:leading-[1.1] widgets:tracking-[-0.03em]">{p.title}</h1>
      {p.status}
      <div className="ml-auto flex flex-wrap items-center gap-2">{p.actions}</div>
    </header>
  );

  if (mode === "widgets") {
    const chips = views.filter((v) => !v.hideInWidgets);
    return (
      <OpenItem.Provider value={{ open, items: p.items }}>
        {header}
        {!term && !p.override && <div className="widget-grid text-[14px] leading-[1.4]">{p.widgets}</div>}
        <div className="mb-3 mt-6 flex items-center gap-3">
          {chips.length > 1 && (
            <ScrollRow className="-mx-1 -my-2.5 flex-1" rowClassName="gap-2 px-1 py-2.5">
              {chips.map((v) =>
                viewLink(
                  v,
                  "flex h-[34px] shrink-0 items-center gap-[7px] whitespace-nowrap rounded-full bg-[var(--card-bg)] px-[13px] text-[13px] font-medium shadow-[var(--card-shadow)] data-[on]:bg-accent data-[on]:text-white data-[on]:shadow-none [&_svg]:size-[15px] [&_svg]:text-[var(--c)] data-[on]:[&_svg]:text-white",
                  <><v.icon strokeWidth={2} /> {v.label}</>,
                  { "--c": v.color } as React.CSSProperties,
                ),
              )}
            </ScrollRow>
          )}
          {searchBox && <div className="hidden w-[210px] shrink-0 @min-[700px]:block">{searchBox}</div>}
        </div>
        {wide ? (
          <div className="card @container p-[18px] text-[14px] leading-[1.4]">{wide}</div>
        ) : (
          <div className="card p-2 text-[14px] leading-[1.4]">
            {view?.above && !term && <div className="p-1.5">{view.above}</div>}
            <div className="grid grid-cols-1 gap-0.5 @min-[560px]:grid-cols-2 @min-[960px]:grid-cols-3">{rows(false)}</div>
            {view?.below && !term && <div className="p-2">{view.below}</div>}
          </div>
        )}
        <Sheet open={!!sheetItem} onClose={closeSheet} title={sheetItem?.title ?? ""}>
          {sheetItem && <div key={sheetItem.id}>{sheetItem.detail()}</div>}
        </Sheet>
      </OpenItem.Provider>
    );
  }

  return (
    <OpenItem.Provider value={{ open, items: p.items }}>
      <div data-panes className="flex min-h-0 flex-1 flex-col text-[14px] leading-[1.4]">
        {header}
        <div
          data-two={p.twoPanes || undefined}
          data-wide={wide ? true : undefined}
          className="panes min-h-0 flex-1"
        >
          {!p.twoPanes && (
            <ScrollRow label={`${p.title} views`} className="pane-side" rowClassName="pane-side-row">
              {p.side && <div className="hidden @min-[900px]:block">{p.side}</div>}
              <div className="contents @min-[900px]:mb-3 @min-[900px]:grid @min-[900px]:grid-cols-2 @min-[900px]:gap-2">
                {p.tiles.map((v) =>
                  viewLink(
                    v,
                    "group flex h-[34px] shrink-0 items-center gap-[7px] whitespace-nowrap rounded-[9px] bg-[var(--card-bg)] px-[11px] text-[13px] font-semibold text-muted shadow-[var(--card-shadow)] transition-colors data-[on]:bg-[var(--c)] data-[on]:text-white @min-[900px]:grid @min-[900px]:h-auto @min-[900px]:grid-cols-[1fr_auto] @min-[900px]:gap-y-1.5 @min-[900px]:rounded-[11px] @min-[900px]:px-2.5 @min-[900px]:py-[9px] @min-[900px]:text-[12.5px]",
                    <>
                      <span className="grid size-5 place-items-center rounded-full bg-[var(--c)] text-white group-data-[on]:bg-white group-data-[on]:text-[var(--c)] @min-[900px]:size-[27px]">
                        <v.icon className="size-3 @min-[900px]:size-[15px]" strokeWidth={2.2} />
                      </span>
                      <b className="order-3 text-right font-bold tabular-nums text-ink group-data-[on]:text-white @min-[900px]:order-none @min-[900px]:text-[18px] @min-[900px]:leading-[27px]">
                        {v.count === undefined ? inView(v.id).length : v.count}
                      </b>
                      <span className="@min-[900px]:col-span-2">{v.label}</span>
                    </>,
                    { "--c": v.color } as React.CSSProperties,
                  ),
                )}
              </div>
              {(p.groups ?? []).filter((g) => g.views.length).map((g) => (
                <div key={g.title} className="contents @min-[900px]:mb-1 @min-[900px]:block">
                  <h2 className="hidden px-[9px] py-1.5 text-[11.5px] font-semibold text-muted @min-[900px]:block">{g.title}</h2>
                  {g.views.map((v) =>
                    viewLink(
                      v,
                      "flex h-[34px] shrink-0 items-center gap-[9px] whitespace-nowrap rounded-[7px] px-[9px] text-[13.5px] transition-colors hover:bg-fill data-[on]:bg-fill data-[on]:font-semibold @min-[900px]:h-8 @min-[900px]:w-full",
                      <>
                        <v.icon className="size-4 shrink-0" strokeWidth={2} style={{ color: v.color }} />
                        <span className="min-w-0 truncate">{v.label}</span>
                        <span className="ml-auto shrink-0 text-[12px] font-normal tabular-nums text-muted">{v.count === undefined ? inView(v.id).length : v.count}</span>
                      </>,
                    ),
                  )}
                </div>
              ))}
              {p.foot && <div className="hidden pt-3 @min-[900px]:mt-auto @min-[900px]:block">{p.foot}</div>}
            </ScrollRow>
          )}

          {wide ? (
            <div className="pane-scroll px-[22px] py-5"><div className="@container">{wide}</div></div>
          ) : (
            <>
              <div className={cn("pane-list", showDetail && "@max-[559px]:hidden")}>
                {searchBox && <div className="px-3 pb-2 pt-3.5">{searchBox}</div>}
                {view?.above && !term && <div className={cn("px-3 pb-2", !searchBox && "pt-3.5")}>{view.above}</div>}
                <div className="pane-scroll flex-1 px-2 pb-3">
                  {rows(true)}
                  {view?.below && !term && <div className="px-2 pt-3">{view.below}</div>}
                </div>
              </div>
              <div className={cn("pane-scroll px-[18px] py-5 @min-[900px]:px-[30px] @min-[900px]:py-[26px]", !showDetail && "@max-[559px]:hidden")}>
                <div className="mx-auto max-w-[560px]">
                  <SoftButton onClick={() => setShowDetail(false)} className="mb-3.5 @min-[560px]:hidden"><ChevronLeft /> Back</SoftButton>
                  {selected && <div key={selected.id} className="@container">{selected.detail()}</div>}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </OpenItem.Provider>
  );
}

// One line in a list. The whole row opens the item; a tick box in `lead` still works on its own.
function Row({ item: i, on, onClick }: { item: PaneItem; on?: boolean; onClick: () => void }) {
  return (
    <div data-on={on || undefined} className="group relative flex min-w-0 items-center gap-[11px] rounded-[9px] p-2 transition-colors hover:bg-fill data-[on]:bg-accent data-[on]:text-white widgets:rounded-[14px] widgets:px-2.5">
      <button type="button" onClick={onClick} aria-label={i.title} aria-current={on || undefined} className="absolute inset-0 rounded-[inherit]" />
      {i.lead ? <span className="relative">{i.lead}</span> : <Tile icon={i.icon} color={i.color} art={i.art} title={i.title} />}
      <span className="pointer-events-none min-w-0 flex-1">
        <span className={cn("block truncate font-medium", i.struck && "line-through opacity-60")}>{i.title}</span>
        {i.sub && <span className="block truncate text-[12.5px] text-muted group-data-[on]:text-white/85">{i.sub}</span>}
      </span>
      {i.right && <span className="pointer-events-none flex shrink-0 items-center">{i.right}</span>}
    </div>
  );
}

// Widgets: an item's details in a pop-up. Esc, Done or a click outside closes it.
function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={(e) => e.target === ref.current && onClose()}
      onClick={(e) => e.target === ref.current && onClose()}
      className="sheet m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-[520px] overflow-y-auto rounded-[30px] p-0 text-ink backdrop:bg-black/30 backdrop:backdrop-blur-[18px]"
    >
      <div className="@container p-6 text-[14px] leading-[1.4]">
        {open && children}
        <div className="mt-5 flex justify-end">
          <SoftButton onClick={onClose}>Done</SoftButton>
        </div>
      </div>
    </dialog>
  );
}

// ---------- Widgets ----------

/** A card in the widget grid. `wide` and `tall` make it two columns or two rows. */
export function Widget({
  icon: Icon,
  title,
  color,
  right,
  wide,
  tall,
  children,
  className,
  style,
  href,
  onClick,
}: {
  icon?: LucideIcon;
  title?: string;
  color?: string;
  right?: React.ReactNode;
  wide?: boolean;
  tall?: boolean;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  href?: string;
  onClick?: () => void;
}) {
  const box = cn("card relative block min-w-0 overflow-hidden px-[18px] py-4 text-left", wide && "@min-[560px]:col-span-2", tall && "row-span-2", (href || onClick) && "transition hover:-translate-y-0.5", className);
  const inner = (
    <>
      {title && (
        <div className="flex items-center gap-[7px] text-[14px] font-semibold" style={{ color }}>
          {Icon && <Icon className="size-4 shrink-0" strokeWidth={2.2} />}
          <h2 className="truncate">{title}</h2>
          {right && <span className="ml-auto shrink-0 text-[13px] font-medium text-muted [&_a]:text-accent">{right}</span>}
        </div>
      )}
      {children}
    </>
  );
  if (href) return <Link href={href} scroll={false} className={box} style={style}>{inner}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cn(box, "flex flex-col [&>*]:w-full")} style={style}>{inner}</button>;
  return <section className={box} style={style}>{inner}</section>;
}

/** A widget with one big number. */
export function NumberWidget({ value, hint, ...w }: { icon: LucideIcon; title: string; color: string; value: React.ReactNode; hint?: React.ReactNode; href?: string; onClick?: () => void }) {
  return (
    <Widget {...w}>
      <div className="mt-6 truncate text-[26px] font-bold leading-[1.15] tracking-[-0.03em] tabular-nums">{value}</div>
      {hint && <div className="mt-1.5 text-muted">{hint}</div>}
    </Widget>
  );
}

/** A widget with a ring and a few words. */
export function RingRow({ ring, title, children }: { ring: React.ReactNode; title?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mt-3.5 flex items-center gap-3.5">
      {ring}
      <div className="min-w-0">
        {title && <div className="font-semibold tabular-nums">{title}</div>}
        {children && <div className="text-[12.5px] text-muted">{children}</div>}
      </div>
    </div>
  );
}

/** Items of the page, listed inside a widget. */
export function WidgetRows({ ids, empty = "All clear.", columns }: { ids: string[]; empty?: string; columns?: boolean }) {
  const { open, items } = useContext(OpenItem);
  const found = ids.flatMap((id) => items.find((i) => i.id === id) ?? []);
  if (!found.length) return <p className="mt-3.5 text-muted">{empty}</p>;
  return (
    <div className={cn("-mx-2 mt-1.5", columns && "grid grid-cols-1 gap-1 @min-[560px]:grid-cols-2")}>
      {found.map((i) => <Row key={i.id} item={i} onClick={() => open(i.id)} />)}
    </div>
  );
}

/** Big icons you tap to open, like an iPad home screen. */
export function WidgetIcons({ ids, empty }: { ids: string[]; empty: string }) {
  const { open, items } = useContext(OpenItem);
  const found = ids.flatMap((id) => items.find((i) => i.id === id) ?? []);
  if (!found.length) return <p className="mt-3.5 text-muted">{empty}</p>;
  return (
    <div className="mt-4 grid grid-cols-4">
      {found.map((i) => (
        <button key={i.id} type="button" onClick={() => open(i.id)} className="group flex min-w-0 flex-col items-center gap-2 px-1 text-[12.5px] font-medium">
          <span className="transition group-hover:scale-105"><Tile icon={i.icon} color={i.color} art={i.art} title={i.title} size={60} /></span>
          <span className="w-full truncate text-center">{i.title}</span>
        </button>
      ))}
    </div>
  );
}
