"use client";

import "./vault.css";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ArrowRight, Check, Clock, Copy, Dices, KeyRound, Lock, LockOpen, Plus, RefreshCw, Search, ShieldCheck, Star, Trash2, Undo2, Wifi } from "lucide-react";
import {
  deleteVaultCategory,
  deleteVaultItemForever,
  getVault,
  keepVaultOpen,
  lockVaultAction,
  markVaultUsed,
  restoreVaultItem,
  setupVault,
  unlockVaultAction,
  type VaultCategoryRow,
  type VaultDeletedRow,
  type VaultItemRow,
  type VaultView,
} from "@/app/actions/vault";
import { FormError, Modal } from "@/components/Modal";
import { daysLeft, KEEP_DELETED_DAYS } from "@/lib/vault-items";
import { makePassword, strength } from "@/lib/vault-password";
import { ScrollRow } from "@/components/ScrollRow";
import { cn } from "@/lib/utils";
import { BankCard, iconOf, ItemButton, Meter, Ring, Secret, Sheet, subtitle, Tile, timeAgo, useLayout, WifiQr } from "./parts";
import { copiedMessage, copySecret, VaultDetail } from "./VaultDetail";
import { lockState } from "@/lib/lock-state";
import { CategoryForm, ChangePasswordForm, ItemForm, type EditOptions } from "./VaultForm";

const IDLE_MINUTES = 5;
const RECENT = 8;

type Open = Extract<VaultView, { status: "open" }>;

/** What the details and forms need from the page. */
export type VaultTools = {
  /** False if the step failed; shows the lock screen if the vault locked itself meanwhile. */
  handle: (r: { locked?: true; error?: string }) => boolean;
  flash: (m: string) => void;
  refresh: () => Promise<void>;
  edit: (item: VaultItemRow | null, options?: EditOptions) => void;
  used: (id: number) => void;
  onLocked: () => void;
};

type Editing = { item: VaultItemRow | null; options: EditOptions; categories: VaultCategoryRow[]; category: number | null };

export function VaultManager({ initial }: { initial: VaultView }) {
  const [view, setView] = useState<VaultView>(initial);
  const layout = useLayout();
  const refresh = useCallback(async () => setView(await getVault()), []);
  const locked = useCallback(() => setView({ status: "locked" }), []);
  // The open add or edit form lives here, not in OpenVault, so what you typed is still there after a lock.
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const showItem = useRef<((id: number) => void) | null>(null); // set by OpenVault
  const open = view.status === "open";
  const patch = useCallback((id: number, change: Partial<VaultItemRow>) => setView((v) => (v.status === "open" ? { ...v, items: v.items.map((i) => (i.id === id ? { ...i, ...change } : i)) } : v)), []);
  const flash = useCallback((msg: string) => {
    const t = { text: msg, n: Date.now() };
    setToast(t);
    window.setTimeout(() => setToast((now) => (now === t ? null : now)), 3500);
  }, []);
  const handle = useCallback(
    (r: { locked?: true; error?: string }) => {
      if (r.locked) {
        locked();
        return false;
      }
      return !r.error;
    },
    [locked],
  );

  return (
    <div className={cn("v-root", layout === "mac" && "v-mac")}>
      {view.status === "open" ? (
        <OpenVault view={view} layout={layout} refresh={refresh} onLocked={locked} patch={patch} handle={handle} flash={flash} onEdit={setEditing} editing={editing !== null} showItem={showItem} />
      ) : (
        <>
          <Bar layout={layout} />
          {view.status === "new" ? <Setup onDone={refresh} /> : <Unlock onDone={refresh} draft={editing !== null} />}
        </>
      )}
      {editing && (
        <Sheet label={editing.item ? "Edit item" : "Add item"} className="form" away={!open} onClose={() => setEditing(null)}>
          <ItemForm
            item={editing.item}
            options={editing.options}
            categories={editing.categories}
            defaultCategory={editing.category}
            tools={{ handle, flash }}
            onClose={() => setEditing(null)}
            onDone={async (id) => {
              setEditing(null);
              await refresh();
              if (id && !editing.item) showItem.current?.(id);
            }}
          />
        </Sheet>
      )}
      {open && toast && <Toast key={toast.n} text={toast.text} />}
    </div>
  );
}

function Bar({ layout, children }: { layout: "mac" | "widgets"; children?: React.ReactNode }) {
  return (
    <header className={cn(layout === "mac" ? "v-bar" : "mb-[22px] flex flex-wrap items-center gap-3")}>
      <h1 className={layout === "mac" ? "" : "text-[34px] font-bold leading-[1.1] tracking-[-0.03em]"}>Vault</h1>
      {children}
    </header>
  );
}

/* ---------- Locked, and first time ---------- */

const GHOSTS = ["#ea4335", "#5856d6", "#34c759", "#0a84ff", "#ff9f0a", "#d6249f", "#30b0c7", "#8e8e93"];
function LockScreen({ children }: { children: React.ReactNode }) {
  return (
    <div className="v-lock">
      <div aria-hidden className="v-ghost">
        {Array.from({ length: 24 }, (_, i) => (i % 2 ? <b key={i} /> : <i key={i} style={{ background: GHOSTS[(i / 2) % GHOSTS.length] }} />))}
      </div>
      {children}
    </div>
  );
}
const LockTile = () => (
  <span aria-hidden className="v-tile mx-auto" style={{ width: 76, height: 76, backgroundColor: "#5856d6" }}><Lock strokeWidth={1.9} /></span>
);

function Setup({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <LockScreen>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          start(async () => {
            const r = await setupVault(String(fd.get("pw")), String(fd.get("confirm")));
            if (r.error) setError(r.error);
            else onDone();
          });
        }}
      >
        <LockTile />
        <h2>Set up your vault</h2>
        <p className="mb-5 mt-1.5 text-muted">Choose a vault password, different from your sign-in password. Everything in the vault is locked with it.</p>
        <div className="pw"><input name="pw" type="password" required minLength={10} autoComplete="new-password" placeholder="Vault password (10+ characters)" aria-label="Vault password" /></div>
        <div className="pw"><input name="confirm" type="password" required autoComplete="new-password" placeholder="Type it again" aria-label="Type the vault password again" /></div>
        <p className="my-3 text-[12.5px] leading-relaxed text-muted">
          <span className="font-medium text-ink">Write it down somewhere safe.</span> If you forget the vault password, nobody can open the vault, not even with a backup.
        </p>
        <FormError message={error} />
        <button type="submit" disabled={pending} className="v-btn main mt-3 w-full">{pending ? "Setting up…" : "Create vault"}</button>
      </form>
    </LockScreen>
  );
}

function Unlock({ onDone, draft }: { onDone: () => void; draft: boolean }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <LockScreen>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const pw = String(new FormData(e.currentTarget).get("pw"));
          start(async () => {
            const r = await unlockVaultAction(pw);
            if (r.error) setError(r.error);
            else await onDone();
          });
        }}
      >
        <LockTile />
        <h2>Vault is locked</h2>
        <p className="mb-5 mt-1.5 text-muted">{draft ? "What you were typing is kept. Enter your vault password to carry on." : "Enter your vault password to open it."}</p>
        <div className="pw">
          <input name="pw" type="password" required autoFocus autoComplete="off" placeholder="Vault password" aria-label="Vault password" />
          <button type="submit" disabled={pending} aria-label={pending ? "Unlocking" : "Unlock"} className="go">{pending ? <RefreshCw className="size-4 animate-spin" /> : <ArrowRight className="size-[18px]" />}</button>
        </div>
        <div className="my-3"><FormError message={error} /></div>
        <p className="text-[12.5px] text-muted">Locks by itself after {IDLE_MINUTES} minutes without use.</p>
      </form>
    </LockScreen>
  );
}

/* ---------- Open ---------- */

type Filter = "all" | "pinned" | "recent" | "security";
type SheetState = { type: "item"; id: number } | { type: "security" } | { type: "deleted" } | null;

function OpenVault({ view, layout, refresh, onLocked, patch, handle, flash, onEdit, editing, showItem }: {
  view: Open;
  layout: "mac" | "widgets";
  refresh: () => Promise<void>;
  onLocked: () => void;
  patch: (id: number, change: Partial<VaultItemRow>) => void;
  handle: VaultTools["handle"];
  flash: VaultTools["flash"];
  onEdit: (editing: Editing) => void;
  editing: boolean;
  showItem: React.RefObject<((id: number) => void) | null>;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [cat, setCat] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [picked, setPicked] = useState(false); // phone-size screens show the list or the details, not both
  const [sheet, setSheet] = useState<SheetState>(null);
  const [newCat, setNewCat] = useState(false);
  const [changePw, setChangePw] = useState(false);

  const lock = useCallback(async () => {
    onLocked();
    await lockVaultAction();
  }, [onLocked]);
  const used = useCallback(
    (id: number) => {
      patch(id, { usedAt: new Date().toISOString() });
      void markVaultUsed(id).then(handle);
    },
    [handle, patch],
  );
  const { items, categories, deleted } = view;
  const edit = useCallback((item: VaultItemRow | null, options: EditOptions = {}) => onEdit({ item, options, categories, category: cat }), [onEdit, categories, cat]);
  const tools: VaultTools = useMemo(() => ({ handle, flash, refresh, edit, used, onLocked }), [handle, flash, refresh, edit, used, onLocked]);

  const catName = (id: number | null) => categories.find((c) => c.id === id)?.name;
  const recent = useMemo(() => items.filter((i) => i.usedAt).sort((a, b) => b.usedAt!.localeCompare(a.usedAt!)).slice(0, RECENT), [items]);
  const pinned = items.filter((i) => i.pinned);
  const weak = items.filter((i) => i.problem === "weak");
  const old = items.filter((i) => i.problem === "old");
  const rated = items.filter((i) => i.kind === "login" && i.accounts.some((a) => a.fields.some((f) => f.strength !== null))).length;

  const s = q.trim().toLowerCase();
  const matches = (i: VaultItemRow) =>
    !s || [i.name, i.website, subtitle(i), ...i.accounts.flatMap((a) => [a.label, a.username])].some((t) => t.toLowerCase().includes(s));
  // A search looks through everything, whatever is picked on the left.
  const base = s ? items : filter === "pinned" ? pinned : filter === "recent" ? recent : filter === "security" ? [...weak, ...old] : cat !== null ? items.filter((i) => i.categoryId === cat) : items;
  const shown = base.filter(matches);
  const selected = items.find((i) => i.id === selectedId) ?? shown[0] ?? null;

  const pickFilter = (f: Filter) => {
    setFilter(f);
    setCat(null);
    setQ("");
    setSelectedId(null);
    setPicked(false);
  };
  const pickCat = (id: number | null) => {
    pickFilter("all");
    setCat(id);
  };
  const openItem = (id: number) => {
    if (layout === "mac") {
      setSelectedId(id);
      setPicked(true);
    } else setSheet({ type: "item", id });
  };
  // A new item was saved: show it.
  useEffect(() => {
    showItem.current = (id) => {
      pickFilter("all");
      openItem(id);
    };
    return () => {
      showItem.current = null;
    };
  });

  const emptyCat = cat !== null && categories.find((c) => c.id === cat)?.count === 0;
  const removeCat = async () => {
    const r = await deleteVaultCategory(cat!);
    if (handle(r)) {
      setCat(null);
      await refresh();
    } else if (r.error) flash(r.error);
  };

  const row = (i: VaultItemRow, extra?: { sub?: string }) => (
    <ItemButton key={i.id} item={i} sub={extra?.sub} star={!extra} on={layout === "mac" && i.id === selected?.id} onClick={() => openItem(i.id)} />
  );
  const problems = (
    <>
      {[["Weak", "Too short or too simple", weak] as const, ["Old", "Not changed for over a year", old] as const].map(
        ([name, text, list]) =>
          list.length > 0 && (
            <div key={name}>
              <p className="v-h flex justify-between gap-2 !pt-3">{name}<span className="font-medium">{text}</span></p>
              {list.map((i) => row(i, { sub: subtitle(i) }))}
            </div>
          ),
      )}
      {!weak.length && !old.length && <Empty text={rated ? "All your passwords look good." : "Passwords you save are checked here."} />}
    </>
  );
  const list =
    filter === "security" && !s ? problems
    : shown.length ? shown.map((i) => (filter === "recent" && !s ? row(i, { sub: timeAgo(i.usedAt!) }) : row(i)))
    : <Empty text={s ? "Nothing matches." : filter === "pinned" ? "Tap the star on an item to pin it here." : filter === "recent" ? "Items you use show up here." : cat !== null ? "Nothing in this category yet." : "Nothing here yet. Tap Add item to save your first login."} />;

  const buttons = (
    <>
      <LockTimer onLock={lock} onLocked={onLocked} hold={editing} />
      <span className="ml-auto" />
      <button type="button" onClick={() => void lock()} className={cn("v-btn", layout === "widgets" && "glass")}><Lock /> Lock</button>
      <button type="button" onClick={() => edit(null)} className="v-btn main"><Plus /> Add item</button>
    </>
  );
  const search = (
    <label className={cn("v-search", layout === "widgets" && "glass w-full sm:w-[280px]")}>
      <Search className="size-4 shrink-0" />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the vault" aria-label="Search the vault" />
    </label>
  );
  const catButtons = (cls: string) =>
    categories.map((c) => {
      const { icon: Icon, color } = iconOf(c.icon);
      return (
        <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => pickCat(c.id)} className={cn(cls, cat === c.id && "on")} style={{ "--c": color } as React.CSSProperties}>
          <Icon strokeWidth={1.9} /> <span className="truncate">{c.name}</span>
          {cls === "v-cat" && <em>{c.count}</em>}
        </button>
      );
    });

  return (
    <>
      <Bar layout={layout}>{buttons}</Bar>

      {layout === "mac" ? (
        <div className={cn("v-panes", picked && "picked")}>
          <ScrollRow label="Vault sections" className="v-p1" rowClassName="v-p1-row">
            <div className="v-tiles">
              {(
                [
                  ["all", "All", KeyRound, "#007aff", items.length],
                  ["pinned", "Pinned", Star, "#ff9f0a", pinned.length],
                  ["recent", "Recent", Clock, "#30b0c7", recent.length],
                  ["security", "Security", ShieldCheck, weak.length + old.length ? "#ff3b30" : "#34c759", weak.length + old.length],
                ] as const
              ).map(([id, name, Icon, color, n]) => {
                const on = filter === id && cat === null;
                return (
                  <button key={id} type="button" aria-pressed={on} onClick={() => pickFilter(id)} className={on ? "on" : ""} style={{ "--c": color } as React.CSSProperties}>
                    <i><Icon strokeWidth={2} /></i>
                    <b>{n}</b>
                    <span>{name}</span>
                  </button>
                );
              })}
            </div>
            <p className="v-h">Categories</p>
            {catButtons("v-cat")}
            <button type="button" onClick={() => setNewCat(true)} className="v-cat quiet"><Plus /> New category</button>
            {emptyCat && <button type="button" onClick={() => void removeCat()} className="v-cat quiet"><Trash2 /> Delete this category</button>}
            <button type="button" onClick={() => setSheet({ type: "deleted" })} className="v-cat quiet last"><Trash2 /> Recently deleted {deleted.length > 0 && <em>{deleted.length}</em>}</button>
            <button type="button" onClick={() => setChangePw(true)} className="v-cat quiet"><KeyRound /> Vault password</button>
          </ScrollRow>
          <div className="v-p2">
            {search}
            <div className="v-scroll">{list}</div>
          </div>
          <div className="v-p3 v-scroll">
            <div>
              <button type="button" onClick={() => setPicked(false)} className="v-btn v-back">All items</button>
              {selected ? <VaultDetail key={`${selected.id}-${selected.updatedAt}`} item={selected} category={catName(selected.categoryId)} tools={tools} onDeleted={() => { setSelectedId(null); setPicked(false); }} /> : <Empty text="Pick an item to see its details." />}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="v-grid">
            <section className="v-c wide">
              <h2 className="ch" style={{ color: "#d98200" }}><Star /> Pinned</h2>
              {pinned.length ? (
                <div className="v-pins">
                  {pinned.slice(0, 5).map((i) => (
                    <button key={i.id} type="button" onClick={() => openItem(i.id)}><Tile name={i.name} kind={i.kind} size={60} /><span>{i.name}</span></button>
                  ))}
                </div>
              ) : <p className="m-auto text-center text-muted">Open an item and tap its star to pin it here.</p>}
            </section>
            <button type="button" className="v-c" onClick={() => setSheet({ type: "security" })}>
              <span className="ch text-positive"><ShieldCheck /> Security</span>
              {rated ? (
                <span className="mt-4 flex items-center gap-3.5">
                  <Ring good={rated - weak.length - old.length} total={rated} size={84} width={9} font={rated > 9 ? 17 : 21} />
                  <span>
                    <span className="block font-semibold">{weak.length + old.length ? `${weak.length + old.length} to fix` : "All good"}</span>
                    <span className="mt-0.5 block text-[12.5px] text-muted">{weak.length > 0 && <span className="block">{weak.length} weak</span>}{old.length > 0 && <span className="block">{old.length} old</span>}</span>
                  </span>
                </span>
              ) : <span className="m-auto text-center text-muted">Passwords you save are checked here.</span>}
            </button>
            <QuickPassword flash={flash} />
            {(() => {
              const card = pinned.find((i) => i.kind === "card") ?? items.find((i) => i.kind === "card");
              return card ? (
                <button type="button" className="v-c bank" onClick={() => openItem(card.id)}><BankCard item={card} /></button>
              ) : (
                <AddWidget icon={<KeyRound />} title="Bank card" text="Keep your card details here." onClick={() => edit(null, { kind: "card" })} />
              );
            })()}
            {(() => {
              const wifi = pinned.find((i) => i.kind === "wifi") ?? items.find((i) => i.kind === "wifi");
              return wifi ? (
                <button type="button" className="v-c" onClick={() => openItem(wifi.id)}>
                  <span className="ch max-w-full" style={{ color: "#1d8fa3" }}><Wifi className="shrink-0" /> <span className="truncate">{wifi.name}</span></span>
                  <span className="mt-3 flex items-center gap-3.5"><WifiQr item={wifi} size={104} onLocked={onLocked} /><span className="text-[12.5px] text-muted">Scan to join</span></span>
                </button>
              ) : (
                <AddWidget icon={<Wifi />} title="Wi-Fi" text="Save your Wi-Fi to get a QR code guests can scan." onClick={() => edit(null, { kind: "wifi" })} />
              );
            })()}
            <section className="v-c wide">
              <h2 className="ch" style={{ color: "#1d8fa3" }}><Clock /> Recent</h2>
              {recent.length ? <div className="v-rec">{recent.slice(0, 4).map((i) => row(i, { sub: timeAgo(i.usedAt!) }))}</div> : <p className="m-auto text-muted">Items you use show up here.</p>}
            </section>
          </div>

          <div className="mt-6">{search}</div>
          <ScrollRow className="v-chips" rowClassName="v-chips-row">
            <button type="button" aria-pressed={cat === null} onClick={() => pickCat(null)} className={cat === null ? "on" : ""}><KeyRound /> All {items.length}</button>
            {catButtons("")}
            <button type="button" onClick={() => setNewCat(true)}><Plus /> New category</button>
            {emptyCat && <button type="button" onClick={() => void removeCat()}><Trash2 /> Delete this category</button>}
          </ScrollRow>
          <div className="v-c">{shown.length ? <div className="v-all -mx-[18px] -my-4">{list}</div> : list}</div>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setSheet({ type: "deleted" })} className="v-btn"><Trash2 /> Recently deleted{deleted.length > 0 && ` (${deleted.length})`}</button>
            <button type="button" onClick={() => setChangePw(true)} className="v-btn"><KeyRound /> Vault password</button>
          </div>
        </>
      )}

      {sheet?.type === "item" && (() => {
        const item = items.find((i) => i.id === sheet.id);
        return item ? (
          <Sheet label={item.name} onClose={() => setSheet(null)}>
            <VaultDetail key={`${item.id}-${item.updatedAt}`} item={item} category={catName(item.categoryId)} tools={tools} onDeleted={() => setSheet(null)} />
            <Done onClick={() => setSheet(null)} />
          </Sheet>
        ) : null;
      })()}
      {sheet?.type === "security" && (
        <Sheet label="Security check" onClose={() => setSheet(null)}>
          <div className="flex items-center gap-[15px]">
            {rated > 0 && <Ring good={rated - weak.length - old.length} total={rated} size={64} width={7} font={rated > 9 ? 13 : 16} />}
            <div>
              <h2 className="text-[23px] font-bold tracking-[-0.025em]">Security check</h2>
              <p className="text-muted">{weak.length + old.length === 0 ? "Nothing to fix" : `${weak.length + old.length} login${weak.length + old.length === 1 ? " needs" : "s need"} a new password`}</p>
            </div>
          </div>
          <div className="v-box px-2 pb-2">{problems}</div>
          <p className="mt-3 text-[12.5px] text-muted">Checked on this laptop only. Nothing is sent out.</p>
          <Done onClick={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet?.type === "deleted" && (
        <Sheet label="Recently deleted" onClose={() => setSheet(null)}>
          <h2 className="text-[23px] font-bold tracking-[-0.025em]">Recently deleted</h2>
          <p className="text-muted">Items stay here for {KEEP_DELETED_DAYS} days, then they&apos;re gone for good.</p>
          <div className="v-box">
            {deleted.map((d) => <DeletedRow key={d.id} row={d} tools={tools} />)}
            {!deleted.length && <Empty text="Nothing deleted." />}
          </div>
          <Done onClick={() => setSheet(null)} />
        </Sheet>
      )}
      <Modal open={newCat} onClose={() => setNewCat(false)} title="New category">
        <CategoryForm tools={tools} onDone={async () => { setNewCat(false); await refresh(); }} />
      </Modal>
      <Modal open={changePw} onClose={() => setChangePw(false)} title="Change vault password">
        <ChangePasswordForm onDone={() => { setChangePw(false); flash("Vault password changed."); }} />
      </Modal>
    </>
  );
}

const Empty = ({ text }: { text: string }) => <p className="px-3 py-8 text-center text-muted">{text}</p>;
const Done = ({ onClick }: { onClick: () => void }) => (
  <div className="mt-4 flex justify-end"><button type="button" onClick={onClick} className="v-btn">Done</button></div>
);

// Shown as a popover so it sits above an open pop-up too.
function Toast({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.showPopover?.(), []);
  return <div ref={ref} popover="manual" role="status" className="v-toast m-0 border-0 [inset-block-start:auto] [inset-inline-end:auto]"><Check className="size-4" /> {text}</div>;
}

function AddWidget({ icon, title, text, onClick }: { icon: React.ReactNode; title: string; text: string; onClick: () => void }) {
  return (
    <button type="button" className="v-c" onClick={onClick}>
      <span className="ch text-muted">{icon} {title}</span>
      <span className="mt-4 block text-muted">{text}</span>
      <span className="mt-auto flex items-center gap-1.5 font-semibold text-accent"><Plus className="size-4" /> Add</span>
    </button>
  );
}

function DeletedRow({ row, tools }: { row: VaultDeletedRow; tools: VaultTools }) {
  const [sure, setSure] = useState(false);
  const left = daysLeft(row.deletedAt);
  const run = async (step: typeof restoreVaultItem, done: string) => {
    const r = await step(row.id);
    if (tools.handle(r)) {
      tools.flash(done);
      await tools.refresh();
    } else if (r.error) tools.flash(r.error);
  };
  return (
    <div className="v-f">
      <Tile name={row.name} kind={row.kind} size={34} />
      <span className="val"><span className="block truncate font-medium">{row.name}</span><span className="block text-[12.5px] text-muted">{sure ? "This can't be undone." : `${left} day${left === 1 ? "" : "s"} left`}</span></span>
      {sure ? (
        <>
          <button type="button" className="v-btn" onClick={() => setSure(false)}>Cancel</button>
          <button type="button" className="v-btn bad" onClick={() => void run(deleteVaultItemForever, "Deleted for good.")}>Delete</button>
        </>
      ) : (
        <>
          <button type="button" className="v-btn" onClick={() => void run(restoreVaultItem, `${row.name} is back in your vault.`)}><Undo2 /> Put back</button>
          <button type="button" className="v-ibtn" title="Delete for good" aria-label={`Delete ${row.name} for good`} onClick={() => setSure(true)}><Trash2 /></button>
        </>
      )}
    </div>
  );
}

// Makes a password without saving anything: for signing up somewhere.
function QuickPassword({ flash }: { flash: (m: string) => void }) {
  const [pw, setPw] = useState("");
  const make = () => setPw(makePassword({ length: 18, numbers: true, symbols: true }));
  useEffect(make, []);
  return (
    <section className="v-c">
      <h2 className="ch" style={{ color: "#6c6ae0" }}><Dices /> New password</h2>
      <p className="mt-4 truncate"><Secret text={pw} /></p>
      <span className="mt-2 flex">{pw && <Meter value={strength(pw)} />}</span>
      <div className="mt-auto flex gap-2">
        <button type="button" className="v-btn main flex-1" onClick={() => void copySecret(pw).then(() => flash(copiedMessage("Password")), () => flash("Couldn't copy. Click the page first, then try again."))}><Copy /> Copy</button>
        <button type="button" className="v-btn !px-2.5" title="Another one" aria-label="Another one" onClick={make}><RefreshCw /></button>
      </div>
    </section>
  );
}

// "Unlocked" while you use the page, then "Locks in 4:55" counting down once you stop. (A number that
// started again on every mouse move looked stuck at 5:00.) Locks the vault when it runs out.
// With `hold` (an add or edit form is open) it doesn't count down, and keeps the server's lock away too.
function LockTimer({ onLock, onLocked, hold }: { onLock: () => Promise<void>; onLocked: () => void; hold: boolean }) {
  const [left, setLeft] = useState(IDLE_MINUTES * 60);
  useEffect(() => {
    let lastUse = Date.now();
    let told = Date.now(); // when the server last heard from us
    let done = false;
    let x = -1;
    let y = -1;
    const bump = (e: Event) => {
      if (e.type === "mousemove") {
        // Browsers can send a move while the mouse is still, and a mouse on a desk can shiver.
        const { screenX, screenY } = e as MouseEvent;
        if (Math.abs(screenX - x) < 3 && Math.abs(screenY - y) < 3) return;
        x = screenX;
        y = screenY;
      }
      lastUse = Date.now();
      setLeft(IDLE_MINUTES * 60);
    };
    const events = ["mousemove", "keydown", "pointerdown", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = setInterval(() => {
      // Behind the site's own lock screen you are signed out: asking the server would leave this page.
      if (done || lockState.locked) return;
      const now = Date.now();
      const s = Math.ceil(IDLE_MINUTES * 60 - (now - lastUse) / 1000);
      if (!hold) setLeft(Math.max(0, s));
      if (s <= 0 && !hold) {
        done = true;
        void onLock();
      } else if ((hold || lastUse > told) && now - told > 20_000) {
        // The server locks on its own clock too, so tell it you're still here.
        told = now;
        void keepVaultOpen().then((r) => r.locked && onLocked(), () => {});
      }
    }, 1000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(t);
    };
  }, [onLock, onLocked, hold]);
  const inUse = left > IDLE_MINUTES * 60 - 5;
  return (
    <span className={cn("v-pill", !hold && left < 60 && "soon")} title={hold ? "Stays open while you add or edit an item" : `Locks by itself after ${IDLE_MINUTES} minutes without use`}>
      <LockOpen className="size-[13px]" /> {hold || inUse ? "Unlocked" : `Locks in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
    </span>
  );
}
