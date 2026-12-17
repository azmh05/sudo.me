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
  VaultLocked,
  vaultStatus,
  type VaultField,
} from "@/lib/vault";

export type VaultCategoryRow = { id: number; name: string; icon: string; count: number };
/** Secret field values are left out; they are fetched one at a time with revealVaultField. */
export type VaultAccountRow = { label: string; username: string; fields: { label: string; secret: boolean; value: string | null }[] };
export type VaultItemRow = {
  id: number;
  categoryId: number | null;
  name: string;
  website: string;
  note: string;
  accounts: VaultAccountRow[];
  updatedAt: string;
};
export type VaultView =
  | { status: "new" }
  | { status: "locked" }
  | { status: "open"; categories: VaultCategoryRow[]; items: VaultItemRow[] };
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

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function getVault(): Promise<VaultView> {
  await requireUser();
  const status = await vaultStatus();
  if (status !== "open") return { status };
  try {
    const [cats, rows] = await Promise.all([
      db.vaultCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { items: true } } } }),
      db.vaultItem.findMany({ orderBy: { updatedAt: "desc" } }),
    ]);
    const items = rows
      .map((r) => {
        const p = openItem(r.data);
        return {
          id: r.id,
          categoryId: r.categoryId,
          name: p.name,
          website: p.website,
          note: p.note,
          accounts: p.accounts.map((a) => ({
            label: a.label,
            username: a.username,
            fields: a.fields.map((f) => ({ label: f.label, secret: f.secret, value: f.secret ? null : f.value })),
          })),
          updatedAt: r.updatedAt.toISOString(),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    return { status: "open", categories: cats.map((c) => ({ id: c.id, name: c.name, icon: c.icon, count: c._count.items })), items };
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
  categoryId: number | null;
  name: string;
  website: string;
  note: string;
  accounts: VaultAccountInput[];
};
export type VaultAccountInput = {
  label: string;
  username: string;
  /** Which saved account this was (while editing), so blank secrets can keep their saved value. */
  from?: number;
  /** A secret field left blank while editing sends keep: its old position, to keep the saved value. */
  fields: (VaultField & { keep?: number })[];
};

export async function saveVaultItem(input: VaultItemInput): Promise<Result & { id?: number }> {
  return guard(async () => {
    const name = str(input?.name, 100);
    if (!name) return { error: "Give the item a name." };
    const categoryId = input.categoryId ? Number(input.categoryId) : null;
    if (categoryId && !(await db.vaultCategory.findUnique({ where: { id: categoryId } }))) return { error: "Choose a category." };

    const old = input.id ? await db.vaultItem.findUnique({ where: { id: Number(input.id) } }) : null;
    if (input.id && !old) return { error: "That item no longer exists." };
    const oldAccounts = old ? openItem(old.data).accounts : [];

    const accounts = (Array.isArray(input.accounts) ? input.accounts : []).slice(0, MAX_ACCOUNTS).map((acc) => {
      const oldFields = typeof acc?.from === "number" ? (oldAccounts[acc.from]?.fields ?? []) : [];
      const fields: VaultField[] = (Array.isArray(acc?.fields) ? acc.fields : [])
        .slice(0, 20)
        .map((f) => {
          const label = str(f?.label, 60);
          const kept = typeof f?.keep === "number" ? oldFields[f.keep] : undefined;
          return { label, secret: Boolean(f?.secret), value: kept ? kept.value : String(f?.value ?? "").slice(0, 2000) };
        })
        .filter((f) => f.label && f.value);
      return { label: str(acc?.label, 60), username: str(acc?.username, 200), fields };
    });
    // Drop empty extra accounts, but always keep at least one.
    const kept = accounts.filter((a, i) => i === 0 || a.username || a.fields.length);

    const data = sealItem({
      name,
      website: str(input.website, 300),
      note: str(input.note, 2000),
      accounts: kept.length ? kept : [{ label: "", username: "", fields: [] }],
    });
    if (old) await db.vaultItem.update({ where: { id: old.id }, data: { data, categoryId } });
    const id = old ? old.id : (await db.vaultItem.create({ data: { data, categoryId } })).id;
    return { ok: true as const, id };
  });
}

export async function deleteVaultItem(id: number): Promise<Result> {
  return guard(async () => {
    await db.vaultItem.deleteMany({ where: { id: Number(id) } });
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
    const count = await db.vaultItem.count({ where: { categoryId: Number(id) } });
    if (count) return { error: "Move or delete its items first." };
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
