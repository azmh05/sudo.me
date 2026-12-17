"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Briefcase,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  HeartPulse,
  IdCard,
  KeyRound,
  Landmark,
  Lock,
  LockKeyhole,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Timer,
  Trash2,
  Wifi,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  addVaultCategory,
  changeVaultPasswordAction,
  deleteVaultCategory,
  deleteVaultItem,
  getVault,
  lockVaultAction,
  revealVaultField,
  saveVaultItem,
  setupVault,
  unlockVaultAction,
  type VaultAccountInput,
  type VaultItemInput,
  type VaultItemRow,
  type VaultView,
} from "@/app/actions/vault";
import { FormError, Modal } from "@/components/Modal";
import { PageHeader } from "@/components/ui";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  "key-round": KeyRound,
  landmark: Landmark,
  mail: Mail,
  smartphone: Smartphone,
  briefcase: Briefcase,
  wifi: Wifi,
  "id-card": IdCard,
  "credit-card": CreditCard,
  "shopping-bag": ShoppingBag,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  globe: Globe,
};
const iconOf = (name?: string) => ICONS[name ?? ""] ?? KeyRound;

const IDLE_MINUTES = 5;
const SHOW_SECONDS = 20;
const CLIPBOARD_SECONDS = 30;
const DESCRIPTION = "Logins, PINs and private notes. Locked with its own password.";

const ago = (iso: string) => {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return days <= 0 ? "changed today" : days === 1 ? "changed yesterday" : `changed ${days} days ago`;
};

export function VaultManager({ initial }: { initial: VaultView }) {
  const [view, setView] = useState<VaultView>(initial);
  const refresh = useCallback(async () => setView(await getVault()), []);
  const locked = useCallback(() => setView({ status: "locked" }), []);

  if (view.status === "new") return <Setup onDone={refresh} />;
  if (view.status === "locked") return <Unlock onDone={refresh} />;
  return <OpenVault view={view} refresh={refresh} onLocked={locked} />;
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageHeader title="Vault" description={DESCRIPTION} />
      <div className="grid min-h-[52vh] place-items-center border-t border-line pt-10">
        <div className="anim-up w-full max-w-[360px] text-center">{children}</div>
      </div>
    </>
  );
}

function LockIcon() {
  return (
    <div className="mx-auto grid size-12 place-items-center rounded-full border border-line text-muted">
      <LockKeyhole className="size-5" strokeWidth={1.75} />
    </div>
  );
}

function Setup({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Centered>
      <LockIcon />
      <h2 className="mt-5 text-[22px] font-medium tracking-[-0.02em]">Set up your vault</h2>
      <p className="mt-1.5 text-[13.5px] text-muted">
        Choose a vault password, different from your sign-in password. Everything in the vault is locked with it.
      </p>
      <form
        className="mt-6 space-y-3 text-left"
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
        <input name="pw" type="password" required minLength={10} autoComplete="new-password" placeholder="Vault password (10+ characters)" aria-label="Vault password" className="input w-full" />
        <input name="confirm" type="password" required autoComplete="new-password" placeholder="Type it again" aria-label="Type the vault password again" className="input w-full" />
        <p className="rounded-lg bg-subtle px-3 py-2.5 text-[12.5px] leading-relaxed text-muted">
          <span className="font-medium text-ink">Write it down somewhere safe.</span> If you forget the vault password, nobody can open the vault, not even with a backup.
        </p>
        <FormError message={error} />
        <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Setting up…" : "Create vault"}</button>
      </form>
    </Centered>
  );
}

function Unlock({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Centered>
      <LockIcon />
      <h2 className="mt-5 text-[22px] font-medium tracking-[-0.02em]">Vault is locked</h2>
      <p className="mt-1.5 text-[13.5px] text-muted">Enter your vault password. It&apos;s different from your sign-in password.</p>
      <form
        className="mt-6 space-y-3 text-left"
        onSubmit={(e) => {
          e.preventDefault();
          const pw = String(new FormData(e.currentTarget).get("pw"));
          start(async () => {
            const r = await unlockVaultAction(pw);
            if (r.error) setError(r.error);
            else onDone();
          });
        }}
      >
        <input name="pw" type="password" required autoFocus autoComplete="off" placeholder="Vault password" aria-label="Vault password" className="input w-full" />
        <FormError message={error} />
        <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Unlocking…" : "Unlock"}</button>
      </form>
      <p className="mt-4 text-[12.5px] text-faint">Locks again after {IDLE_MINUTES} minutes without use.</p>
    </Centered>
  );
}

type Editing = { item: VaultItemRow | null } | null;

function OpenVault({ view, refresh, onLocked }: { view: Extract<VaultView, { status: "open" }>; refresh: () => Promise<void>; onLocked: () => void }) {
  const [cat, setCat] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(view.items[0]?.id ?? null);
  const [editing, setEditing] = useState<Editing>(null);
  const [newCat, setNewCat] = useState(false);
  const [changePw, setChangePw] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const lastUse = useRef(Date.now());

  const lock = useCallback(async () => {
    await lockVaultAction();
    onLocked();
  }, [onLocked]);

  // Lock after IDLE_MINUTES without any activity on this page.
  useEffect(() => {
    const bump = () => (lastUse.current = Date.now());
    const events = ["mousemove", "keydown", "pointerdown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = setInterval(() => {
      if (Date.now() - lastUse.current > IDLE_MINUTES * 60_000) void lock();
    }, 10_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      clearInterval(t);
    };
  }, [lock]);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((m) => (m === msg ? null : m)), 3500);
  }, []);

  // Every step answers { locked: true } if the vault locked itself meanwhile.
  const handle = useCallback(
    (r: { locked?: true; error?: string }) => {
      if (r.locked) {
        onLocked();
        return false;
      }
      return !r.error;
    },
    [onLocked],
  );

  const catName = useMemo(() => new Map(view.categories.map((c) => [c.id, c])), [view.categories]);
  const shown = view.items.filter((i) => {
    if (cat !== null && i.categoryId !== cat) return false;
    const s = q.trim().toLowerCase();
    return !s || i.name.toLowerCase().includes(s) || i.accounts.some((a) => a.username.toLowerCase().includes(s)) || i.website.toLowerCase().includes(s);
  });
  const selected = view.items.find((i) => i.id === selectedId) ?? null;

  return (
    <>
      <PageHeader
        title="Vault"
        description={DESCRIPTION}
        actions={
          <div className="flex gap-2">
            <button type="button" onClick={() => void lock()} className="btn-outline">
              <Lock className="size-4" strokeWidth={1.75} /> Lock vault
            </button>
            <button type="button" onClick={() => setEditing({ item: null })} className="btn-primary">
              <Plus className="size-4" strokeWidth={1.75} /> Add item
            </button>
          </div>
        }
      />

      <div className="grid border-t border-line @4xl:grid-cols-[180px_1fr] @5xl:grid-cols-[180px_minmax(0,1fr)_360px]">
        {/* Categories */}
        <nav className="flex gap-1 overflow-x-auto py-4 @4xl:flex-col @4xl:border-r @4xl:border-line @4xl:pr-4">
          <CatButton icon={KeyRound} label="All items" count={view.items.length} on={cat === null} onClick={() => setCat(null)} />
          {view.categories.map((c) => (
            <CatButton key={c.id} icon={iconOf(c.icon)} label={c.name} count={c.count} on={cat === c.id} onClick={() => setCat(c.id)} />
          ))}
          <button type="button" onClick={() => setNewCat(true)} className="flex h-[34px] shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] text-faint hover:text-ink">
            <Plus className="size-4" strokeWidth={1.75} /> New category
          </button>
          {cat !== null && catName.get(cat)?.count === 0 && (
            <button
              type="button"
              onClick={async () => {
                const r = await deleteVaultCategory(cat);
                if (handle(r)) {
                  setCat(null);
                  await refresh();
                } else if (r.error) flash(r.error);
              }}
              className="flex h-[34px] shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-[13px] text-faint hover:text-negative"
            >
              <Trash2 className="size-4" strokeWidth={1.75} /> Delete this category
            </button>
          )}
          <button type="button" onClick={() => setChangePw(true)} className="mt-auto hidden h-[34px] shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-[12.5px] text-faint hover:text-ink @4xl:flex">
            <KeyRound className="size-4" strokeWidth={1.75} /> <span className="whitespace-nowrap">Change vault password</span>
          </button>
        </nav>

        {/* List */}
        <div className="min-w-0 py-4 @4xl:px-6 @5xl:border-r @5xl:border-line">
          <label className="input mb-2 flex w-full items-center gap-2 text-faint">
            <Search className="size-4 shrink-0" strokeWidth={1.75} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the vault" aria-label="Search the vault" className="w-full bg-transparent text-ink outline-none placeholder:text-faint" />
          </label>
          {shown.length === 0 ? (
            <p className="py-10 text-center text-[13.5px] text-muted">{view.items.length ? "Nothing matches." : "Nothing here yet. Tap Add item to save your first login."}</p>
          ) : (
            <ul>
              {shown.map((i) => {
                const c = i.categoryId ? catName.get(i.categoryId) : undefined;
                const Icon = iconOf(c?.icon);
                const on = i.id === selectedId;
                return (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(i.id)}
                      className={cn("flex h-14 w-full items-center gap-3 border-b px-2.5 text-left transition-colors", on ? "rounded-lg border-transparent bg-subtle" : "border-line hover:bg-subtle/50")}
                    >
                      <span className={cn("grid size-[34px] shrink-0 place-items-center rounded-[9px] text-muted", on ? "bg-surface" : "bg-subtle")}>
                        <Icon className="size-4" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px]">{i.name}</span>
                        <span className="block truncate text-[12.5px] text-faint">{i.accounts.length > 1 ? `${i.accounts.length} accounts` : i.accounts[0]?.username || i.website || " "}</span>
                      </span>
                      <span className="hidden shrink-0 text-[12.5px] text-faint sm:block">{c?.name}</span>
                    </button>
                    {on && (
                      <div className="border-b border-line py-4 @5xl:hidden">
                        <Detail key={i.id} item={i} category={c} onEdit={() => setEditing({ item: i })} handle={handle} flash={flash} refresh={refresh} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Details (wide screens) */}
        <div className="hidden py-5 pl-7 @5xl:block">
          {selected ? (
            <Detail
              key={selected.id}
              item={selected}
              category={selected.categoryId ? catName.get(selected.categoryId) : undefined}
              onEdit={() => setEditing({ item: selected })}
              handle={handle}
              flash={flash}
              refresh={refresh}
            />
          ) : (
            <p className="pt-8 text-[13.5px] text-muted">Pick an item to see its details.</p>
          )}
        </div>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?.item ? "Edit item" : "Add item"}>
        {editing && (
          <ItemForm
            item={editing.item}
            categories={view.categories}
            defaultCategory={cat}
            onDone={async (id) => {
              setEditing(null);
              await refresh();
              if (id) setSelectedId(id);
            }}
            handle={handle}
          />
        )}
      </Modal>
      <Modal open={newCat} onClose={() => setNewCat(false)} title="New category">
        <CategoryForm
          onDone={async () => {
            setNewCat(false);
            await refresh();
          }}
          handle={handle}
        />
      </Modal>
      <Modal open={changePw} onClose={() => setChangePw(false)} title="Change vault password">
        <ChangePasswordForm
          onDone={() => {
            setChangePw(false);
            flash("Vault password changed.");
          }}
        />
      </Modal>

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-[10px] bg-ink px-4 py-2.5 text-[13px] text-bg shadow-[var(--pop-shadow)] lg:bottom-28">
          <Check className="size-4" /> {toast}
        </div>
      )}
    </>
  );
}

function CatButton({ icon: Icon, label, count, on, onClick }: { icon: LucideIcon; label: string; count: number; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex h-[34px] shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors", on ? "bg-subtle text-ink" : "text-muted hover:text-ink")}
    >
      <Icon className="size-4" strokeWidth={1.75} />
      <span className="whitespace-nowrap">{label}</span>
      <span className="ml-auto pl-3 text-[12px] text-faint">{count}</span>
    </button>
  );
}

// Copies text, then empties the clipboard after CLIPBOARD_SECONDS (if it still holds the same text).
async function copySecret(text: string) {
  await navigator.clipboard.writeText(text);
  window.setTimeout(async () => {
    try {
      if ((await navigator.clipboard.readText()) === text) await navigator.clipboard.writeText("");
    } catch {
      // Reading the clipboard needs permission; clear it anyway while the page has focus.
      if (document.hasFocus()) await navigator.clipboard.writeText("").catch(() => {});
    }
  }, CLIPBOARD_SECONDS * 1000);
}

function IconBtn({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} className="grid size-[30px] shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:bg-subtle hover:text-ink">
      {children}
    </button>
  );
}

function Detail({
  item,
  category,
  onEdit,
  handle,
  flash,
  refresh,
}: {
  item: VaultItemRow;
  category?: { name: string; icon: string };
  onEdit: () => void;
  handle: (r: { locked?: true; error?: string }) => boolean;
  flash: (m: string) => void;
  refresh: () => Promise<void>;
}) {
  const [shown, setShown] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timers = useRef<Record<string, number>>({});
  const Icon = iconOf(category?.icon);

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach((id) => window.clearTimeout(id));
  }, []);

  // Secrets are named "account-field", e.g. "1-0" is the first field of the second account.
  const fetchValue = async (k: string) => {
    const [a, i] = k.split("-").map(Number);
    const r = await revealVaultField(item.id, a, i);
    if (!handle(r)) {
      if (r.error) flash(r.error);
      return null;
    }
    return r.value ?? null;
  };

  const toggle = async (i: string) => {
    if (shown[i] !== undefined) {
      setShown(({ [i]: _gone, ...rest }) => rest);
      return;
    }
    const v = await fetchValue(i);
    if (v === null) return;
    setShown((s) => ({ ...s, [i]: v }));
    window.clearTimeout(timers.current[i]);
    timers.current[i] = window.setTimeout(() => setShown(({ [i]: _gone, ...rest }) => rest), SHOW_SECONDS * 1000);
  };

  const copy = async (label: string, value: string | null, secretIndex?: string) => {
    const v = value ?? (secretIndex !== undefined ? (shown[secretIndex] ?? (await fetchValue(secretIndex))) : null);
    if (v === null) return;
    try {
      await copySecret(v);
      flash(secretIndex !== undefined ? `${label} copied. Clipboard clears in ${CLIPBOARD_SECONDS} s.` : `${label} copied.`);
    } catch {
      flash("Couldn't copy. Click the page first, then try again.");
    }
  };

  const site = item.website && (/^https?:\/\//i.test(item.website) ? item.website : `https://${item.website}`);

  return (
    <div className="anim-up">
      <div className="flex items-center gap-3">
        <span className="grid size-[42px] shrink-0 place-items-center rounded-[10px] bg-subtle text-muted">
          <Icon className="size-[18px]" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[18px] font-medium tracking-[-0.01em]">{item.name}</p>
          <p className="text-[12.5px] text-faint">{[category?.name, ago(item.updatedAt)].filter(Boolean).join(" · ")}</p>
        </div>
      </div>

      <dl className="mt-3">
        {item.accounts.map((acc, a) => {
          const boxed = item.accounts.length > 1 || Boolean(acc.label);
          const rows = (
            <>
              {acc.username && (
                <Row label="Username">
                  <span className="min-w-0 flex-1 truncate">{acc.username}</span>
                  <IconBtn title="Copy username" onClick={() => void copy("Username", acc.username)}><Copy className="size-3.5" /></IconBtn>
                </Row>
              )}
              {acc.fields.map((f, i) => {
                const k = `${a}-${i}`;
                return (
                  <Row key={k} label={f.label}>
                    {f.secret ? (
                      <>
                        {shown[k] !== undefined ? (
                          <span className="min-w-0 flex-1 break-all font-mono text-[13.5px]">
                            {shown[k]} <span className="ml-1 font-sans text-[12px] text-faint">hides in {SHOW_SECONDS} s</span>
                          </span>
                        ) : (
                          <span className="min-w-0 flex-1 tracking-[0.2em] text-muted">••••••••</span>
                        )}
                        <IconBtn title={shown[k] !== undefined ? "Hide" : "Show"} onClick={() => void toggle(k)}>
                          {shown[k] !== undefined ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                        </IconBtn>
                        <IconBtn title={`Copy ${f.label}`} onClick={() => void copy(f.label, null, k)}><Copy className="size-3.5" /></IconBtn>
                      </>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 break-words">{f.value}</span>
                        <IconBtn title={`Copy ${f.label}`} onClick={() => void copy(f.label, f.value)}><Copy className="size-3.5" /></IconBtn>
                      </>
                    )}
                  </Row>
                );
              })}
            </>
          );
          return boxed ? (
            <div key={a} className="mb-3 rounded-xl border border-line px-3.5 pt-2.5 [&>div:last-child]:border-b-0">
              <p className="text-[12px] font-semibold text-accent">{accountName(acc.label, a)}</p>
              {rows}
            </div>
          ) : (
            <div key={a}>{rows}</div>
          );
        })}
        {item.website && (
          <Row label="Website">
            <span className="min-w-0 flex-1 truncate">{item.website}</span>
            <a href={site || undefined} target="_blank" rel="noreferrer noopener" title="Open website" className="grid size-[30px] shrink-0 place-items-center rounded-lg border border-line text-muted hover:bg-subtle hover:text-ink">
              <ExternalLink className="size-3.5" />
            </a>
          </Row>
        )}
        {item.note && (
          <Row label="Note" last>
            <span className="whitespace-pre-wrap text-[13.5px] text-muted">{item.note}</span>
          </Row>
        )}
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onEdit} className="btn-outline">Edit</button>
        {confirmDelete ? (
          <>
            <button
              type="button"
              onClick={async () => {
                const r = await deleteVaultItem(item.id);
                if (handle(r)) {
                  flash("Item deleted.");
                  await refresh();
                }
              }}
              className="btn-outline border-negative/40 text-negative"
            >
              Yes, delete
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="btn-ghost">Cancel</button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="btn-outline text-negative">Delete</button>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1"><ShieldCheck className="size-3.5" /> Encrypted</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1"><Timer className="size-3.5" /> Locks after {IDLE_MINUTES} min</span>
      </div>
    </div>
  );
}

const accountName = (label: string, i: number) => (label ? `Account ${i + 1} · ${label}` : `Account ${i + 1}`);

function Row({ label, last, children }: { label: string; last?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn("py-3", !last && "border-b border-line")}>
      <dt className="text-[12px] text-faint">{label}</dt>
      <dd className="mt-1 flex items-center gap-2 text-[14px]">{children}</dd>
    </div>
  );
}

type FieldDraft = { label: string; value: string; secret: boolean; keep?: number };
type AccountDraft = { label: string; username: string; from?: number; fields: FieldDraft[] };
const MAX_ACCOUNTS = 10;
const newAccount = (): AccountDraft => ({ label: "", username: "", fields: [{ label: "Password", value: "", secret: true }] });

function ItemForm({
  item,
  categories,
  defaultCategory,
  onDone,
  handle,
}: {
  item: VaultItemRow | null;
  categories: { id: number; name: string }[];
  defaultCategory: number | null;
  onDone: (id?: number) => void;
  handle: (r: { locked?: true; error?: string }) => boolean;
}) {
  const [categoryId, setCategoryId] = useState<number | null>(item?.categoryId ?? defaultCategory ?? categories[0]?.id ?? null);
  const [accounts, setAccounts] = useState<AccountDraft[]>(() =>
    item
      ? item.accounts.map((acc, a) => ({
          label: acc.label,
          username: acc.username,
          from: a,
          fields: acc.fields.map((f, i) => ({ label: f.label, value: f.value ?? "", secret: f.secret, keep: f.secret ? i : undefined })),
        }))
      : [newAccount()],
  );
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const setAccount = (a: number, patch: Partial<AccountDraft>) => setAccounts((list) => list.map((x, j) => (j === a ? { ...x, ...patch } : x)));

  return (
    <form
      autoComplete="off"
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const input: VaultItemInput = {
          id: item?.id,
          categoryId,
          name: String(fd.get("name") ?? ""),
          website: String(fd.get("website") ?? ""),
          note: String(fd.get("note") ?? ""),
          accounts: accounts.map(
            (acc): VaultAccountInput => ({
              label: acc.label,
              username: acc.username,
              from: acc.from,
              // A secret left empty while editing keeps its saved value.
              fields: acc.fields.map((f) => (f.keep !== undefined && !f.value ? { ...f, keep: f.keep } : { label: f.label, value: f.value, secret: f.secret })),
            }),
          ),
        };
        start(async () => {
          const r = await saveVaultItem(input);
          if (r.locked) return void handle(r);
          if (r.error) return setError(r.error);
          onDone(("id" in r && r.id) || item?.id);
        });
      }}
    >
      <div>
        <p className="label">Category</p>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={cn("rounded-full border px-3 py-1 text-[12.5px] transition-colors", categoryId === c.id ? "border-ink bg-ink text-bg" : "border-line text-muted hover:text-ink")}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="v-name" className="label">Name</label>
        <input id="v-name" name="name" required maxLength={100} defaultValue={item?.name} placeholder="e.g. Google" className="input" />
      </div>

      {accounts.map((acc, a) => (
        <AccountEditor
          key={a}
          index={a}
          many={accounts.length > 1}
          draft={acc}
          onChange={(patch) => setAccount(a, patch)}
          onRemove={() => setAccounts((list) => list.filter((_, j) => j !== a))}
        />
      ))}
      {accounts.length < MAX_ACCOUNTS && (
        <button
          type="button"
          onClick={() => setAccounts((list) => [...list, newAccount()])}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-faint text-[13.5px] font-medium text-accent hover:bg-subtle"
        >
          <Plus className="size-4" strokeWidth={2} /> Add another account
        </button>
      )}

      <div>
        <label htmlFor="v-site" className="label">Website</label>
        <input id="v-site" name="website" maxLength={300} defaultValue={item?.website} placeholder="Optional" className="input" />
      </div>
      <div>
        <label htmlFor="v-note" className="label">Note</label>
        <textarea id="v-note" name="note" maxLength={2000} rows={3} defaultValue={item?.note} placeholder="Optional" className="input h-auto py-2" />
      </div>
      <FormError message={error} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

// One account inside an item: an optional name (e.g. Personal), a username and its fields.
function AccountEditor({
  index,
  many,
  draft,
  onChange,
  onRemove,
}: {
  index: number;
  many: boolean;
  draft: AccountDraft;
  onChange: (patch: Partial<AccountDraft>) => void;
  onRemove: () => void;
}) {
  const [showing, setShowing] = useState<Record<number, boolean>>({});
  const id = `v-acc-${index}`;
  const fields = draft.fields;
  const setField = (i: number, patch: Partial<FieldDraft>) => onChange({ fields: fields.map((f, j) => (j === i ? { ...f, ...patch } : f)) });

  return (
    <div className={cn("space-y-3", many && "rounded-xl border border-line p-3.5")}>
      {many && (
        <div className="flex items-center gap-2">
          <p className="shrink-0 text-[12.5px] font-semibold text-accent">Account {index + 1}</p>
          <input
            value={draft.label}
            onChange={(e) => onChange({ label: e.target.value })}
            placeholder="Name it, e.g. Personal (optional)"
            aria-label={`Account ${index + 1} name`}
            maxLength={60}
            className="input h-8 min-w-0 flex-1 text-[13px]"
          />
          <button type="button" title="Remove this account" aria-label={`Remove account ${index + 1}`} onClick={onRemove} className="grid size-8 shrink-0 place-items-center rounded-lg text-faint hover:text-negative">
            <Trash2 className="size-4" />
          </button>
        </div>
      )}
      <div>
        <label htmlFor={`${id}-user`} className="label">Username or email</label>
        <input id={`${id}-user`} value={draft.username} onChange={(e) => onChange({ username: e.target.value })} maxLength={200} className="input" />
      </div>
      <div className="space-y-2">
        <p className="label mb-0">Fields <span className="font-normal text-faint">(password, PIN, security answers…)</span></p>
        {fields.map((f, i) => (
          <div key={i} className="flex items-center gap-2">
            <input value={f.label} onChange={(e) => setField(i, { label: e.target.value })} placeholder="Label" aria-label="Field name" maxLength={60} className="input w-[38%] shrink-0" />
            <input
              value={f.value}
              onChange={(e) => setField(i, { value: e.target.value })}
              type={f.secret && !showing[i] ? "password" : "text"}
              autoComplete="new-password"
              placeholder={f.keep !== undefined ? "Unchanged" : "Value"}
              aria-label={`${f.label || "Field"} value`}
              className="input min-w-0 flex-1"
            />
            <button
              type="button"
              title={f.secret ? "Secret: hidden until you tap the eye" : "Not secret: always shown"}
              onClick={() => (f.secret ? setShowing((s) => ({ ...s, [i]: !s[i] })) : setField(i, { secret: true }))}
              className="grid size-9 shrink-0 place-items-center rounded-lg border border-line text-muted hover:text-ink"
            >
              {f.secret ? showing[i] ? <EyeOff className="size-4" /> : <Eye className="size-4" /> : <Globe className="size-4" />}
            </button>
            <button type="button" title="Remove field" onClick={() => onChange({ fields: fields.filter((_, j) => j !== i) })} className="grid size-9 shrink-0 place-items-center rounded-lg text-faint hover:text-negative">
              <X className="size-4" />
            </button>
          </div>
        ))}
        <div className="flex gap-3 text-[13px]">
          <button type="button" onClick={() => onChange({ fields: [...fields, { label: "", value: "", secret: true }] })} className="text-muted hover:text-ink">+ Secret field</button>
          <button type="button" onClick={() => onChange({ fields: [...fields, { label: "", value: "", secret: false }] })} className="text-muted hover:text-ink">+ Normal field</button>
        </div>
      </div>
    </div>
  );
}

const ICON_CHOICES = Object.keys(ICONS);

function CategoryForm({ onDone, handle }: { onDone: () => void; handle: (r: { locked?: true; error?: string }) => boolean }) {
  const [icon, setIcon] = useState("key-round");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      autoComplete="off"
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("name") ?? "");
        start(async () => {
          const r = await addVaultCategory(name, icon);
          if (r.locked) return void handle(r);
          if (r.error) return setError(r.error);
          onDone();
        });
      }}
    >
      <div>
        <label htmlFor="vc-name" className="label">Name</label>
        <input id="vc-name" name="name" required maxLength={40} placeholder="e.g. Shopping" className="input" />
      </div>
      <div>
        <p className="label">Icon</p>
        <div className="flex flex-wrap gap-1.5">
          {ICON_CHOICES.map((k) => {
            const I = ICONS[k];
            return (
              <button key={k} type="button" onClick={() => setIcon(k)} aria-label={k} className={cn("grid size-9 place-items-center rounded-lg border", icon === k ? "border-ink bg-ink text-bg" : "border-line text-muted hover:text-ink")}>
                <I className="size-4" strokeWidth={1.75} />
              </button>
            );
          })}
        </div>
      </div>
      <FormError message={error} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Adding…" : "Add category"}</button>
    </form>
  );
}

function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await changeVaultPasswordAction(String(fd.get("current")), String(fd.get("next")), String(fd.get("confirm")));
          if (r.error) setError(r.error);
          else onDone();
        });
      }}
    >
      <input name="current" type="password" required autoComplete="off" placeholder="Current vault password" aria-label="Current vault password" className="input" />
      <input name="next" type="password" required minLength={10} autoComplete="new-password" placeholder="New vault password (10+ characters)" aria-label="New vault password" className="input" />
      <input name="confirm" type="password" required autoComplete="new-password" placeholder="Type the new one again" aria-label="Type the new vault password again" className="input" />
      <FormError message={error} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Changing…" : "Change vault password"}</button>
    </form>
  );
}
