"use server";

import bcrypt from "bcryptjs";
import { requireUser } from "@/lib/auth";
import { rawDb as db } from "@/lib/db";
import {
  changeVaultPassword,
  createVault,
  lockVault,
  MAX_ACCOUNTS,
  openItem,
  sealItem,
  unlockVault,
  vaultKey,
  VaultLocked,
  vaultStatus,
} from "@/lib/vault";
import qrcode from "qrcode-generator";
import { isExpired, isOld, VAULT_KINDS, wifiOf, wifiText, type VaultField, type VaultKind, type VaultPlain } from "@/lib/vault-items";
import { cleanLogo } from "@/lib/vault-logos";
import { isPasswordField, strength, type Strength } from "@/lib/vault-password";

export type VaultCategoryRow = { id: number; name: string; icon: string; count: number };
/** Secret field values are left out; they are fetched one at a time with revealVaultField. */
export type VaultAccountRow = { label: string; username: string; fields: VaultFieldRow[] };
/** strength is only set for passwords. */
export type VaultFieldRow = { label: string; secret: boolean; value: string | null; strength: Strength | null };
export type VaultItemRow = {
  id: number;
  categoryId: number | null;
  name: string;
  website: string;
  note: string;
  kind: VaultKind;
  accounts: VaultAccountRow[];
  pinned: boolean;
  usedAt: string | null;
  updatedAt: string;
  /** Logins only: a password that is weak, or not changed for over a year. */
  problem: "weak" | "old" | null;
  /** "letter" or an uploaded picture. Without it, the logo is found by name. */
  logo?: string;
  /** Bank cards: the last 4 digits, to tell cards apart. */
  last4: string | null;
};
export type VaultDeletedRow = { id: number; name: string; kind: VaultKind; website: string; logo?: string; deletedAt: string };
export type VaultView =
  | { status: "new" }
  | { status: "locked" }
  | { status: "open"; categories: VaultCategoryRow[]; items: VaultItemRow[]; deleted: VaultDeletedRow[] };
type Result = { ok?: true; error?: string; locked?: true };

const ICONS = new Set(["key-round", "landmark", "mail", "smartphone", "briefcase", "wifi", "id-card", "credit-card", "shopping-bag", "graduation-cap", "heart-pulse", "globe"]);

// Runs a vault step; if the vault locked itself meanwhile, says so instead of failing.
async function guard<T extends object>(fn: () => Promise<T>): Promise<T | { locked: true }> {
  await requireUser();
  try {
    return await fn();
  } catch (e) {
    if (e instanceof VaultLocked) return { locked: true };
    throw e;
  }
}

// When a password was last changed. Older items didn't record it, so use the item's own date.
const changedOf = (f: VaultField, updatedAt: Date) => f.changedAt ?? updatedAt.toISOString();

function problemOf(p: VaultPlain, updatedAt: Date): "weak" | "old" | null {
  if (p.kind !== "login") return null;
  const passwords = p.accounts.flatMap((a) => a.fields).filter(isPasswordField);
  if (passwords.some((f) => strength(f.value) === 1)) return "weak";
  return passwords.some((f) => isOld(changedOf(f, updatedAt))) ? "old" : null;
}

function last4Of(p: VaultPlain): string | null {
  if (p.kind !== "card") return null;
  const digits = p.accounts[0]?.fields.find((f) => /number/i.test(f.label))?.value.replace(/\D/g, "") ?? "";
  return digits.length >= 12 ? digits.slice(-4) : null;
}

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function getVault(): Promise<VaultView> {
  await requireUser();
  const status = await vaultStatus();
  if (status !== "open") return { status };
  try {
    const [cats, rows] = await Promise.all([
      db.vaultCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
      db.vaultItem.findMany(),
    ]);
    const all = rows.map((r) => ({ r, p: openItem(r.data) }));

    // Items stay in Recently deleted for 30 days, then go for good.
    const expired = all.filter(({ p }) => isExpired(p));
    if (expired.length) await db.vaultItem.deleteMany({ where: { OR: expired.map(({ r }) => ({ id: r.id, data: r.data })) } });

    const deleted = all
      .filter(({ p }) => p.deletedAt && !isExpired(p))
      .map(({ r, p }) => ({ id: r.id, name: p.name, kind: p.kind, website: p.website, logo: p.logo, deletedAt: p.deletedAt! }))
      .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
    const items = all
      .filter(({ p }) => !p.deletedAt)
      .map(({ r, p }) => ({
        id: r.id,
        categoryId: r.categoryId,
        name: p.name,
        website: p.website,
        note: p.note,
        kind: p.kind,
        accounts: p.accounts.map((a) => ({
          label: a.label,
          username: a.username,
          fields: a.fields.map((f) => ({
            label: f.label,
            secret: f.secret,
            value: f.secret ? null : f.value,
            strength: isPasswordField(f) ? strength(f.value) : null,
          })),
        })),
        pinned: p.pinned,
        usedAt: p.usedAt ?? null,
        updatedAt: r.updatedAt.toISOString(),
        problem: problemOf(p, r.updatedAt),
        last4: last4Of(p),
        logo: p.logo,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    const count = (id: number) => items.filter((i) => i.categoryId === id).length;
    return { status: "open", categories: cats.map((c) => ({ id: c.id, name: c.name, icon: c.icon, count: count(c.id) })), items, deleted };
  } catch (e) {
    if (e instanceof VaultLocked) return { status: "locked" };
    throw e;
  }
}

export async function setupVault(password: string, confirm: string): Promise<Result> {
  const user = await requireUser();
  const pw = String(password ?? "");
  if (pw.length < 10) return { error: "Use at least 10 characters." };
  if (pw !== String(confirm ?? "")) return { error: "The two passwords don't match." };
  const full = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (full && (await bcrypt.compare(pw, full.passwordHash))) return { error: "Use a different password from your sign-in password." };
  try {
    await createVault(pw);
  } catch {
    return { error: "The vault is already set up." };
  }
  return { ok: true };
}

export async function unlockVaultAction(password: string): Promise<Result> {
  await requireUser();
  const err = await unlockVault(String(password ?? ""));
  return err ? { error: err } : { ok: true };
}

export async function lockVaultAction(): Promise<void> {
  await requireUser();
  lockVault();
}

/** The page calls this while you're busy on it, so the server's 5-minute lock starts from your last move. */
export async function keepVaultOpen(): Promise<Result> {
  return guard(async () => {
    vaultKey();
    return { ok: true as const };
  });
}

// Changes one item's details (pin, last used, deleted) without counting it as an edit. If the item
// was saved again in between, it starts over from the newest copy, so no edit is ever lost.
async function patchItem(id: number, patch: (p: VaultPlain) => VaultPlain): Promise<Result> {
  for (let i = 0; i < 5; i++) {
    const row = await db.vaultItem.findUnique({ where: { id: Number(id) } });
    if (!row) return { error: "That item no longer exists." };
    const { count } = await db.vaultItem.updateMany({
      where: { id: row.id, data: row.data },
      data: { data: sealItem(patch(openItem(row.data))), updatedAt: row.updatedAt },
    });
    if (count) return { ok: true };
  }
  return { error: "Couldn't save that. Try again." };
}

export async function pinVaultItem(id: number, pinned: boolean): Promise<Result> {
  return guard(() => patchItem(id, (p) => ({ ...p, pinned: Boolean(pinned) })));
}

/** Remembers when an item was last used, for the Recent list. */
export async function markVaultUsed(id: number): Promise<Result> {
  return guard(() => patchItem(id, (p) => ({ ...p, usedAt: new Date().toISOString() })));
}

/** The black and white squares of a "join this Wi-Fi" QR code, one string of 0s and 1s per row. */
export async function wifiQr(id: number): Promise<{ rows?: string[]; locked?: true; error?: string }> {
  return guard(async () => {
    const row = await db.vaultItem.findUnique({ where: { id: Number(id) } });
    if (!row) return { error: "That item no longer exists." };
    const { ssid, password } = wifiOf(openItem(row.data));
    if (!ssid) return { error: "Add the network name to get a QR code." };
    try {
      const qr = qrcode(0, "M");
      // One character per byte, so names with accents or emoji work too.
      qr.addData(Buffer.from(wifiText(ssid, password), "utf8").toString("latin1"), "Byte");
      qr.make();
      const n = qr.getModuleCount();
      return { rows: Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (qr.isDark(y, x) ? "1" : "0")).join("")) };
    } catch {
      return { error: "This name or password is too long for a QR code." };
    }
  });
}

export async function revealVaultField(itemId: number, account: number, index: number): Promise<{ value?: string; locked?: true; error?: string }> {
  return guard(async () => {
    const row = await db.vaultItem.findUnique({ where: { id: Number(itemId) } });
    if (!row) return { error: "That item no longer exists." };
    const f = openItem(row.data).accounts[Number(account)]?.fields[Number(index)];
    return f ? { value: f.value } : { error: "That field no longer exists." };
  });
}

export type VaultItemInput = {
  id?: number;
  kind: VaultKind;
  categoryId: number | null;
  name: string;
  website: string;
  note: string;
  logo?: string;
  accounts: VaultAccountInput[];
};
export type VaultAccountInput = {
  label: string;
  username: string;
  /** Which saved account this was (while editing), so blank secrets can keep their saved value. */
  from?: number;
  /** A secret field left blank while editing sends keep: its old position, to keep the saved value. */
  fields: { label: string; value: string; secret: boolean; keep?: number }[];
};

export async function saveVaultItem(input: VaultItemInput): Promise<Result & { id?: number }> {
  return guard(async () => {
    const name = str(input?.name, 100);
    if (!name) return { error: "Give the item a name." };
    const categoryId = input.categoryId ? Number(input.categoryId) : null;
    if (categoryId && !(await db.vaultCategory.findUnique({ where: { id: categoryId } }))) return { error: "Choose a category." };

    const old = input.id ? await db.vaultItem.findUnique({ where: { id: Number(input.id) } }) : null;
    if (input.id && !old) return { error: "That item no longer exists." };
    const oldPlain = old ? openItem(old.data) : null;
    if (oldPlain?.deletedAt) return { error: "That item is in Recently deleted. Put it back first." };
    const oldAccounts = oldPlain?.accounts ?? [];
    const now = new Date().toISOString();

    const accounts = (Array.isArray(input.accounts) ? input.accounts : []).slice(0, MAX_ACCOUNTS).map((acc) => {
      const oldFields = typeof acc?.from === "number" ? (oldAccounts[acc.from]?.fields ?? []) : [];
      const fields: VaultField[] = (Array.isArray(acc?.fields) ? acc.fields : [])
        .slice(0, 20)
        .map((f) => {
          const label = str(f?.label, 60);
          const kept = typeof f?.keep === "number" ? oldFields[f.keep] : undefined;
          const value = kept ? kept.value : String(f?.value ?? "").slice(0, 2000);
          // Typing the same value again doesn't count as changing it.
          const same = kept ?? oldFields.find((o) => o.label === label && o.value === value);
          return { label, secret: Boolean(f?.secret), value, changedAt: same && old ? changedOf(same, old.updatedAt) : now };
        })
        .filter((f) => f.label && f.value);
      return { label: str(acc?.label, 60), username: str(acc?.username, 200), fields };
    });
    // Drop empty extra accounts, but always keep at least one.
    const kept = accounts.filter((a, i) => i === 0 || a.username || a.fields.length);

    const logo = cleanLogo(input.logo);
    if (input.logo && !logo) return { error: "That picture can't be used. Try another one." };

    const data = sealItem({
      kind: VAULT_KINDS.includes(input.kind) ? input.kind : (oldPlain?.kind ?? "login"),
      name,
      website: str(input.website, 300),
      note: str(input.note, 2000),
      accounts: kept.length ? kept : [{ label: "", username: "", fields: [] }],
      ...(logo ? { logo } : {}),
      pinned: oldPlain?.pinned ?? false,
      ...(oldPlain?.usedAt ? { usedAt: oldPlain.usedAt } : {}),
    });
    if (old) await db.vaultItem.update({ where: { id: old.id }, data: { data, categoryId } });
    const id = old ? old.id : (await db.vaultItem.create({ data: { data, categoryId } })).id;
    return { ok: true as const, id };
  });
}

/** Moves an item to Recently deleted, where it stays for 30 days. */
export async function deleteVaultItem(id: number): Promise<Result> {
  return guard(() => patchItem(id, (p) => ({ ...p, deletedAt: new Date().toISOString() })));
}

export async function restoreVaultItem(id: number): Promise<Result> {
  return guard(() => patchItem(id, ({ deletedAt: _gone, ...p }) => p));
}

/** Deletes an item for good. Only works on one already in Recently deleted. */
export async function deleteVaultItemForever(id: number): Promise<Result> {
  return guard(async () => {
    const row = await db.vaultItem.findUnique({ where: { id: Number(id) } });
    if (row && !openItem(row.data).deletedAt) return { error: "Delete it first, then remove it for good." };
    if (row) await db.vaultItem.deleteMany({ where: { id: row.id, data: row.data } });
    return { ok: true as const };
  });
}

export async function addVaultCategory(name: string, icon: string): Promise<Result> {
  return guard(async () => {
    const n = str(name, 40);
    if (!n) return { error: "Give the category a name." };
    if (await db.vaultCategory.findUnique({ where: { name: n } })) return { error: "You already have that category." };
    const max = await db.vaultCategory.aggregate({ _max: { sortOrder: true } });
    await db.vaultCategory.create({ data: { name: n, icon: ICONS.has(icon) ? icon : "key-round", sortOrder: (max._max.sortOrder ?? 0) + 1 } });
    return { ok: true as const };
  });
}

export async function deleteVaultCategory(id: number): Promise<Result> {
  return guard(async () => {
    const rows = await db.vaultItem.findMany({ where: { categoryId: Number(id) }, select: { data: true } });
    if (rows.some((r) => !openItem(r.data).deletedAt)) return { error: "Move or delete its items first." };
    await db.vaultCategory.deleteMany({ where: { id: Number(id) } });
    return { ok: true as const };
  });
}

export async function changeVaultPasswordAction(current: string, next: string, confirm: string): Promise<Result> {
  const user = await requireUser();
  const pw = String(next ?? "");
  if (pw.length < 10) return { error: "Use at least 10 characters." };
  if (pw !== String(confirm ?? "")) return { error: "The two new passwords don't match." };
  const full = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (full && (await bcrypt.compare(pw, full.passwordHash))) return { error: "Use a different password from your sign-in password." };
  const err = await changeVaultPassword(String(current ?? ""), pw);
  return err ? { error: err } : { ok: true };
}
