// The Vault: logins, PINs and private notes, encrypted with a key made from the vault password.
//
// - The vault password is never saved. It is turned into a key with scrypt (slow on purpose,
//   so guessing is slow too), and the key is kept only in the server's memory while unlocked.
// - Each item is one encrypted blob (AES-256-GCM): its name, website, note and one or more
//   accounts (each with its own username and fields, e.g. two Google accounts in one item).
//   The database and backups only ever hold the encrypted text.
// - The vault locks itself after LOCK_MINUTES without use, on sign-out and on auto-lock.
import crypto from "node:crypto";
import { promisify } from "node:util";
import { rawDb as db } from "./db";

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number, opts: crypto.ScryptOptions) => Promise<Buffer>;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const CHECK_TEXT = "zak.hub vault ok";
export const LOCK_MINUTES = 5;
const MAX_TRIES = 5;

export type VaultField = { label: string; value: string; secret: boolean };
export type VaultAccount = { label: string; username: string; fields: VaultField[] };
export type VaultPlain = { name: string; website: string; note: string; accounts: VaultAccount[] };
export const MAX_ACCOUNTS = 10;

// Kept on globalThis so every part of the server sees the same unlocked state.
type State = { key: Buffer | null; lastUse: number; wrong: number; waitUntil: number };
const g = globalThis as unknown as { __vault?: State };
const state: State = (g.__vault ??= { key: null, lastUse: 0, wrong: 0, waitUntil: 0 });

function seal(key: Buffer, text: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

function open(key: Buffer, b64: string) {
  const buf = Buffer.from(b64, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key, buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

const deriveKey = (password: string, salt: Buffer) => scrypt(password.normalize("NFKC"), salt, 32, SCRYPT);

export class VaultLocked extends Error {
  constructor() {
    super("The vault is locked.");
  }
}

export function lockVault() {
  state.key?.fill(0);
  state.key = null;
}

// The key, if the vault is unlocked and was used in the last LOCK_MINUTES.
export function vaultKey(): Buffer {
  if (state.key && Date.now() - state.lastUse > LOCK_MINUTES * 60_000) lockVault();
  if (!state.key) throw new VaultLocked();
  state.lastUse = Date.now();
  return state.key;
}

export async function vaultStatus(): Promise<"new" | "locked" | "open"> {
  if (!(await db.vaultMeta.findUnique({ where: { id: 1 } }))) return "new";
  try {
    vaultKey();
    return "open";
  } catch {
    return "locked";
  }
}

export const DEFAULT_CATEGORIES = [
  ["Banking", "landmark"],
  ["Email", "mail"],
  ["Social & apps", "smartphone"],
  ["Work & study", "briefcase"],
  ["Wi-Fi", "wifi"],
  ["IDs & numbers", "id-card"],
  ["Other", "key-round"],
] as const;

export async function createVault(password: string) {
  if (await db.vaultMeta.findUnique({ where: { id: 1 } })) throw new Error("The vault already exists.");
  const salt = crypto.randomBytes(16);
  const key = await deriveKey(password, salt);
  await db.$transaction([
    db.vaultMeta.create({ data: { id: 1, salt: salt.toString("base64"), check: seal(key, CHECK_TEXT) } }),
    ...DEFAULT_CATEGORIES.map(([name, icon], i) =>
      db.vaultCategory.upsert({ where: { name }, create: { name, icon, sortOrder: i }, update: {} }),
    ),
  ]);
  state.key = key;
  state.lastUse = Date.now();
}

// Returns null when unlocked, or a message to show.
export async function unlockVault(password: string): Promise<string | null> {
  const meta = await db.vaultMeta.findUnique({ where: { id: 1 } });
  if (!meta) return "Set up the vault first.";
  const wait = Math.ceil((state.waitUntil - Date.now()) / 1000);
  if (wait > 0) return `Too many wrong tries. Try again in ${wait} seconds.`;
  const key = await deriveKey(password, Buffer.from(meta.salt, "base64"));
  let ok = false;
  try {
    ok = open(key, meta.check) === CHECK_TEXT;
  } catch {
    ok = false;
  }
  if (!ok) {
    state.wrong += 1;
    if (state.wrong >= MAX_TRIES) {
      state.wrong = 0;
      state.waitUntil = Date.now() + 60_000;
      return "Too many wrong tries. Try again in 1 minute.";
    }
    return "That vault password isn't right.";
  }
  state.wrong = 0;
  state.key = key;
  state.lastUse = Date.now();
  return null;
}

// New vault password: re-encrypts every item with the new key, in one step.
export async function changeVaultPassword(current: string, next: string): Promise<string | null> {
  const meta = await db.vaultMeta.findUnique({ where: { id: 1 } });
  if (!meta) return "Set up the vault first.";
  const oldKey = await deriveKey(current, Buffer.from(meta.salt, "base64"));
  try {
    if (open(oldKey, meta.check) !== CHECK_TEXT) return "The current vault password isn't right.";
  } catch {
    return "The current vault password isn't right.";
  }
  const salt = crypto.randomBytes(16);
  const newKey = await deriveKey(next, salt);
  const items = await db.vaultItem.findMany({ select: { id: true, data: true } });
  await db.$transaction([
    ...items.map((it) => db.vaultItem.update({ where: { id: it.id }, data: { data: seal(newKey, open(oldKey, it.data)) } })),
    db.vaultMeta.update({ where: { id: 1 }, data: { salt: salt.toString("base64"), check: seal(newKey, CHECK_TEXT) } }),
  ]);
  state.key = newKey;
  state.lastUse = Date.now();
  return null;
}

export const sealItem = (plain: VaultPlain) => seal(vaultKey(), JSON.stringify(plain));

// Items saved before accounts existed had one username and one list of fields: that becomes account 1.
type StoredItem = Partial<VaultPlain> & { username?: string; fields?: VaultField[] };
export function openItem(data: string): VaultPlain {
  const p = JSON.parse(open(vaultKey(), data)) as StoredItem;
  const accounts: VaultAccount[] = Array.isArray(p.accounts)
    ? p.accounts.map((a) => ({ label: a?.label ?? "", username: a?.username ?? "", fields: Array.isArray(a?.fields) ? a.fields : [] }))
    : [{ label: "", username: p.username ?? "", fields: Array.isArray(p.fields) ? p.fields : [] }];
  return { name: p.name ?? "", website: p.website ?? "", note: p.note ?? "", accounts: accounts.length ? accounts : [{ label: "", username: "", fields: [] }] };
}
