"use client";

import { useEffect, useState, useTransition } from "react";
import { Copy, Dices, Eye, EyeOff, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { addVaultCategory, changeVaultPasswordAction, saveVaultItem, type VaultAccountInput, type VaultCategoryRow, type VaultItemRow } from "@/app/actions/vault";
import { FormError } from "@/components/Modal";
import type { VaultKind } from "@/lib/vault-items";
import { isPasswordField, makePassword, MAX_LENGTH, MIN_LENGTH, strength, type MakeOptions } from "@/lib/vault-password";
import { isPicture, LETTER } from "@/lib/vault-logos";
import { cn } from "@/lib/utils";
import { autoLogo, ICONS, KINDS, kindOf, Meter, Secret, StrengthLabel, Tile, type TileItem } from "./parts";
import { copiedMessage, copySecret } from "./VaultDetail";
import type { VaultTools } from "./VaultManager";

export type EditOptions = { kind?: VaultKind; addAccount?: boolean; makePassword?: boolean };
type FieldDraft = { key: number; label: string; value: string; secret: boolean; keep?: number };
type AccountDraft = { key: number; label: string; username: string; from?: number; fields: FieldDraft[] };
const MAX_ACCOUNTS = 10;

let nextKey = 1;
const newField = (label: string, secret: boolean): FieldDraft => ({ key: nextKey++, label, value: "", secret });

// The lines each kind of item starts with. More can always be added.
const TEMPLATE: Record<VaultKind, [label: string, secret: boolean, placeholder: string][]> = {
  login: [["Password", true, "Password"]],
  card: [["Card number", true, "0000 0000 0000 0000"], ["Expires", false, "MM/YY"], ["Name on card", false, "As printed on the card"], ["Card PIN", true, "PIN"]],
  wifi: [["Network", false, "Wi-Fi name"], ["Password", true, "Wi-Fi password"]],
  id: [["Full name", false, "As on the card"], ["Number", true, "ID number"], ["Expires", false, "Optional"]],
  note: [],
};
const NAME_HINT: Record<VaultKind, string> = { login: "e.g. Spotify", card: "e.g. Maybank debit", wifi: "e.g. Home Wi-Fi", id: "e.g. MyKad", note: "e.g. Laptop recovery key" };
const CATEGORY_ICON: Partial<Record<VaultKind, string>> = { login: "smartphone", card: "landmark", wifi: "wifi", id: "id-card" };

const newAccount = (kind: VaultKind): AccountDraft => ({ key: nextKey++, label: "", username: "", fields: TEMPLATE[kind].map(([l, s]) => newField(l, s)) });
const filled = (f: FieldDraft) => f.keep !== undefined || f.value !== "";

export function ItemForm({
  item,
  options,
  categories,
  defaultCategory,
  tools,
  onClose,
  onDone,
}: {
  item: VaultItemRow | null;
  options: EditOptions;
  categories: VaultCategoryRow[];
  defaultCategory: number | null;
  tools: Pick<VaultTools, "handle" | "flash">;
  onClose: () => void;
  onDone: (id?: number) => void;
}) {
  const categoryFor = (k: VaultKind) => categories.find((c) => c.icon === CATEGORY_ICON[k])?.id;
  const [kind, setKind] = useState<VaultKind>(item?.kind ?? options.kind ?? "login");
  const [categoryId, setCategoryId] = useState<number | null>(item ? item.categoryId : (defaultCategory ?? categoryFor(options.kind ?? "login") ?? categories[0]?.id ?? null));
  const [pickedCategory, setPickedCategory] = useState(item !== null || defaultCategory !== null);
  const [accounts, setAccounts] = useState<AccountDraft[]>(() => {
    if (!item) return [newAccount(options.kind ?? "login")];
    const list = item.accounts.map((acc, a): AccountDraft => ({
      key: nextKey++,
      label: acc.label,
      username: acc.username,
      from: a,
      fields: acc.fields.map((f, i) => ({ key: nextKey++, label: f.label, value: f.value ?? "", secret: f.secret, keep: f.secret ? i : undefined })),
    }));
    return options.addAccount && list.length < MAX_ACCOUNTS ? [...list, newAccount("login")] : list;
  });
  // The one password line with the password maker open.
  const [maker, setMaker] = useState<number | null>(() => {
    if (!options.makePassword || !item) return null;
    const weak = item.accounts.flatMap((a, x) => a.fields.map((f, i) => ({ f, key: accounts[x].fields[i].key }))).filter((x) => x.f.strength !== null);
    return (weak.find((x) => x.f.strength === 1) ?? weak[0])?.key ?? null;
  });
  const [name, setName] = useState(item?.name ?? "");
  const [website, setWebsite] = useState(item?.website ?? "");
  const [logo, setLogo] = useState(item?.logo);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const setAccount = (a: number, patch: Partial<AccountDraft>) => setAccounts((list) => list.map((x, j) => (j === a ? { ...x, ...patch } : x)));

  function pickKind(k: VaultKind) {
    setKind(k);
    if (!pickedCategory) setCategoryId(categoryFor(k) ?? categories[0]?.id ?? null);
    // Keep whatever is already filled in, and add the lines this kind usually has.
    setAccounts((list) =>
      list.map((acc, a) => {
        const kept = acc.fields.filter(filled);
        const missing = a === 0 ? TEMPLATE[k].filter(([l]) => !kept.some((f) => f.label === l)).map(([l, s]) => newField(l, s)) : [];
        return { ...acc, fields: [...kept, ...missing] };
      }),
    );
  }

  return (
    <form
      autoComplete="off"
      className="v-form"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await saveVaultItem({
            id: item?.id,
            kind,
            categoryId,
            name,
            website: kind === "login" ? website : (item?.website ?? ""),
            note: String(fd.get("note") ?? ""),
            logo,
            accounts: accounts.map(
              (acc): VaultAccountInput => ({
                label: acc.label,
                username: acc.username,
                from: acc.from,
                // A secret left empty while editing keeps its saved value.
                fields: acc.fields.map((f) => ({ label: f.label, value: f.value, secret: f.secret, ...(f.keep !== undefined && !f.value ? { keep: f.keep } : {}) })),
              }),
            ),
          });
          if (r.locked) return void tools.handle(r);
          if (r.error) return setError(r.error);
          onDone(("id" in r && r.id) || item?.id);
        });
      }}
    >
      <div className="side">
        <div className="flex items-center mac:sm:hidden">
          <h2 className="flex-1 text-[22px] font-bold tracking-[-0.025em]">{item ? "Edit item" : "Add to vault"}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="v-ibtn"><X /></button>
        </div>
        <p className="v-h hidden mac:sm:block">What is it?</p>
        <div role="radiogroup" aria-label="Kind of item" className="v-kinds">
          {KINDS.map((k) => (
            <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => pickKind(k.id)}>
              <span aria-hidden className="v-tile" style={{ width: 42, height: 42, backgroundColor: k.color }}><k.icon strokeWidth={1.9} /></span>
              {k.name}
            </button>
          ))}
        </div>
      </div>

      <div className="body min-w-0">
        <h2 className="hidden text-[16px] font-semibold mac:sm:block">{item ? `Edit ${item.name}` : `New ${kind === "id" || kind === "wifi" ? kindOf(kind).name : kindOf(kind).name.toLowerCase()}`}</h2>
        <div className="v-box">
          <label className="v-f">
            <span className="l">Name</span>
            <input name="name" type="text" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder={NAME_HINT[kind]} autoFocus={!item} />
          </label>
          <label className="v-f">
            <span className="l">Category</span>
            <select
              value={categoryId ?? ""}
              onChange={(e) => {
                setPickedCategory(true);
                setCategoryId(e.target.value ? Number(e.target.value) : null);
              }}
            >
              <option value="">No category</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          {kind === "login" && (
            <label className="v-f">
              <span className="l">Website</span>
              <input name="website" type="text" inputMode="url" maxLength={300} value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Optional" />
            </label>
          )}
          <LogoRow item={{ name, kind, website: kind === "login" ? website : item?.website, logo, accounts }} onChange={setLogo} onError={setError} />
        </div>

        {accounts.map((acc, a) => (
          <AccountEditor
            key={acc.key}
            index={a}
            many={accounts.length > 1}
            kind={kind}
            draft={acc}
            maker={maker}
            setMaker={setMaker}
            flash={tools.flash}
            onChange={(patch) => setAccount(a, patch)}
            onRemove={() => setAccounts((list) => list.filter((_, j) => j !== a))}
          />
        ))}
        {kind === "login" && accounts.length < MAX_ACCOUNTS && (
          <button type="button" onClick={() => setAccounts((list) => [...list, newAccount("login")])} className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-faint text-[13.5px] font-medium text-accent">
            <Plus className="size-4" /> Add another account
          </button>
        )}

        <label className="v-box block px-3.5 py-2.5">
          <span className="block text-[13px] text-muted">Note</span>
          <textarea name="note" maxLength={2000} rows={kind === "note" ? 6 : 2} defaultValue={item?.note} placeholder={kind === "note" ? "Anything private" : "Optional"} className="mt-1 block w-full resize-y bg-transparent outline-none" />
        </label>

        <div className="mt-3"><FormError message={error} /></div>
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="v-btn">Cancel</button>
          <button type="submit" disabled={pending} className="v-btn main">{pending ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </form>
  );
}

// Shrinks a picture to a small square, so the vault stays quick to open.
async function smallPicture(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const size = 160;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#fff"; // behind see-through logos
    c.fillRect(0, 0, size, size);
    const scale = size / Math.max(img.naturalWidth || size, img.naturalHeight || size);
    const w = (img.naturalWidth || size) * scale;
    const h = (img.naturalHeight || size) * scale;
    c.imageSmoothingQuality = "high";
    c.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
    return canvas.toDataURL("image/webp", 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// The item's logo: found by its name, a picture of your own, or just the letter.
function LogoRow({ item, onChange, onError }: { item: TileItem; onChange: (logo?: string) => void; onError: (m?: string) => void }) {
  const auto = autoLogo(item);
  const letter = item.kind === "login" ? "letter" : "icon";
  const own = isPicture(item.logo);
  return (
    <div className="v-f">
      <span className="l">Logo</span>
      <Tile item={item} size={32} />
      <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{own ? "Your picture" : item.logo ? `Plain ${letter}` : auto ? auto.name : "None found"}</span>
      {(own || item.logo) && <button type="button" onClick={() => onChange(undefined)} className="shrink-0 text-[13px] text-accent">{auto ? `Use ${auto.name}` : "Remove"}</button>}
      {!item.logo && auto && <button type="button" onClick={() => onChange(LETTER)} className="shrink-0 text-[13px] text-accent">Use {letter}</button>}
      <label className="relative mr-1.5 shrink-0 cursor-pointer text-[13px] text-accent has-focus-visible:underline">
        Upload
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={async (e) => {
            const input = e.currentTarget;
            const file = input.files?.[0];
            if (!file) return;
            try {
              onChange(await smallPicture(file));
              onError(undefined);
            } catch {
              onError("That picture can't be opened. Try a PNG or JPG.");
            }
            input.value = "";
          }}
        />
      </label>
    </div>
  );
}

// One account inside an item: an optional name (e.g. Personal), a username and its lines.
function AccountEditor({
  index,
  many,
  kind,
  draft,
  maker,
  setMaker,
  flash,
  onChange,
  onRemove,
}: {
  index: number;
  many: boolean;
  kind: VaultKind;
  draft: AccountDraft;
  maker: number | null;
  setMaker: (key: number | null) => void;
  flash: (m: string) => void;
  onChange: (patch: Partial<AccountDraft>) => void;
  onRemove: () => void;
}) {
  const [showing, setShowing] = useState<Record<number, boolean>>({});
  const fields = draft.fields;
  const setField = (key: number, patch: Partial<FieldDraft>) => onChange({ fields: fields.map((f) => (f.key === key ? { ...f, ...patch } : f)) });
  const template = TEMPLATE[kind];

  return (
    <>
      <div className="v-box">
        {(many || draft.label) && (
          <div className="v-f">
            <span className="l font-semibold !text-accent">Account {index + 1}</span>
            <input type="text" value={draft.label} onChange={(e) => onChange({ label: e.target.value })} placeholder="Name it, e.g. Personal" aria-label={`Account ${index + 1} name`} maxLength={60} />
            {many && <button type="button" title="Remove this account" aria-label={`Remove account ${index + 1}`} onClick={onRemove} className="v-ibtn"><Trash2 /></button>}
          </div>
        )}
        {(kind === "login" || draft.username) && (
          <label className="v-f">
            <span className="l">Username</span>
            <input type="text" value={draft.username} onChange={(e) => onChange({ username: e.target.value })} placeholder="Email or username" maxLength={200} />
          </label>
        )}
        {fields.map((f) => {
          const known = template.find(([l, s]) => l === f.label && s === f.secret);
          const password = isPasswordField(f);
          return (
            <div key={f.key} className="v-f">
              {known ? (
                <span className="l">{f.label}</span>
              ) : (
                <input type="text" className="l !flex-none" value={f.label} onChange={(e) => setField(f.key, { label: e.target.value })} placeholder="Label" aria-label="Line name" maxLength={60} />
              )}
              <input
                value={f.value}
                onChange={(e) => setField(f.key, { value: e.target.value })}
                type={f.secret && !showing[f.key] ? "password" : "text"}
                autoComplete="new-password"
                placeholder={f.keep !== undefined ? "Unchanged" : (known?.[2] ?? "Value")}
                aria-label={`${f.label || "Line"} value`}
                maxLength={2000}
              />
              {password && f.value && maker !== f.key && <StrengthLabel value={strength(f.value)} />}
              {password && (
                <button type="button" title="Make a password" aria-label="Make a password" aria-expanded={maker === f.key} onClick={() => setMaker(maker === f.key ? null : f.key)} className={cn("v-ibtn", maker === f.key && "!text-accent")}>
                  <Dices />
                </button>
              )}
              {f.secret && f.value && (
                <button type="button" title={showing[f.key] ? "Hide" : "Show"} aria-label={showing[f.key] ? "Hide" : "Show"} onClick={() => setShowing((s) => ({ ...s, [f.key]: !s[f.key] }))} className="v-ibtn">
                  {showing[f.key] ? <EyeOff /> : <Eye />}
                </button>
              )}
              {!known && (
                <button type="button" title="Remove line" aria-label={`Remove ${f.label || "line"}`} onClick={() => onChange({ fields: fields.filter((x) => x.key !== f.key) })} className="v-ibtn"><X /></button>
              )}
            </div>
          );
        })}
        <div className="v-f !min-h-[40px] !gap-4 text-[13px] text-muted">
          <button type="button" onClick={() => onChange({ fields: [...fields, newField("", true)] })} className="hover:text-ink">+ Secret line</button>
          <button type="button" onClick={() => onChange({ fields: [...fields, newField("", false)] })} className="hover:text-ink">+ Normal line</button>
        </div>
      </div>
      {fields.some((f) => f.key === maker) && (
        <PasswordMaker key={maker} editing={fields.find((f) => f.key === maker)?.keep !== undefined} flash={flash} onMake={(pw) => setField(maker!, { value: pw })} />
      )}
    </>
  );
}

// Makes a random password, straight into the line above it.
function PasswordMaker({ editing, flash, onMake }: { editing: boolean; flash: (m: string) => void; onMake: (pw: string) => void }) {
  const [opts, setOpts] = useState<MakeOptions>({ length: 20, numbers: true, symbols: true });
  const [pw, setPw] = useState("");
  const make = (o: MakeOptions) => {
    const p = makePassword(o);
    setOpts(o);
    setPw(p);
    onMake(p);
  };
  useEffect(() => {
    make(opts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const s = strength(pw);
  const Toggle = (k: "numbers" | "symbols", label: string) => (
    <button type="button" role="switch" aria-checked={opts[k]} onClick={() => make({ ...opts, [k]: !opts[k] })} className="flex items-center gap-2 text-[13px]">
      {label} <span className="v-switch" />
    </button>
  );
  return (
    <div className="v-box">
      <div className="v-f">
        <span className="val"><Secret text={pw} /></span>
        <button type="button" title="Another one" aria-label="Another one" onClick={() => make(opts)} className="v-ibtn"><RefreshCw /></button>
        <button type="button" title="Copy password" aria-label="Copy password" onClick={() => void copySecret(pw).then(() => flash(copiedMessage("Password")), () => flash("Couldn't copy."))} className="v-ibtn"><Copy /></button>
      </div>
      <div className="v-f !pr-3.5">
        <Meter value={s} />
        <span className="w-[84px] text-right"><StrengthLabel value={s} /></span>
      </div>
      <label className="v-f !pr-3.5">
        <span className="l">Length <b className="tabular-nums text-ink">{opts.length}</b></span>
        <input type="range" min={MIN_LENGTH} max={MAX_LENGTH} value={opts.length} onChange={(e) => make({ ...opts, length: Number(e.target.value) })} />
      </label>
      <div className="v-f justify-between !pr-3.5">{Toggle("numbers", "Numbers")}{Toggle("symbols", "Symbols")}</div>
      {editing && <p className="border-t border-line px-3.5 py-2.5 text-[12.5px] text-muted">Change it on the website too. Saving here only changes your vault.</p>}
    </div>
  );
}

export function CategoryForm({ tools, onDone }: { tools: VaultTools; onDone: () => void }) {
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
          if (r.locked) return void tools.handle(r);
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
        <div className="flex flex-wrap gap-2">
          {Object.entries(ICONS).map(([k, { icon: Icon, color }]) => (
            <button key={k} type="button" onClick={() => setIcon(k)} aria-label={k} aria-pressed={icon === k} className={cn("grid size-9 place-items-center rounded-[10px] text-white transition-opacity", icon === k ? "shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--accent)]" : "opacity-60 hover:opacity-100")} style={{ background: color }}>
              <Icon className="size-4" strokeWidth={1.9} />
            </button>
          ))}
        </div>
      </div>
      <FormError message={error} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Adding…" : "Add category"}</button>
    </form>
  );
}

export function ChangePasswordForm({ onDone }: { onDone: () => void }) {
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
