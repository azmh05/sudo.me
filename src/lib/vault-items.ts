import { cleanLogo } from "./vault-logos";

// What a Vault item looks like, and small helpers with no database in them (see vault.ts for the lock).

export const VAULT_KINDS = ["login", "card", "wifi", "id", "note"] as const;
export type VaultKind = (typeof VAULT_KINDS)[number];

/** changedAt: when this value was last changed (missing on items saved before it was recorded). */
export type VaultField = { label: string; value: string; secret: boolean; changedAt?: string };
export type VaultAccount = { label: string; username: string; fields: VaultField[] };
export type VaultPlain = {
  kind: VaultKind;
  name: string;
  website: string;
  note: string;
  accounts: VaultAccount[];
  pinned: boolean;
  usedAt?: string; // last time something in it was shown or copied
  logo?: string; // "letter" or an uploaded picture; without it the logo is found by name (see vault-logos.ts)
  deletedAt?: string; // set while it's in Recently deleted
};

export const KEEP_DELETED_DAYS = 30;
export const OLD_PASSWORD_DAYS = 365;
const DAY = 86_400_000;

/** Fills in what older items don't have, so everything ever saved still opens. */
type StoredItem = Partial<VaultPlain> & { username?: string; fields?: VaultField[] };
export function readItem(p: StoredItem): VaultPlain {
  // Items saved before accounts existed had one username and one list of fields: that becomes account 1.
  const accounts: VaultAccount[] = Array.isArray(p.accounts)
    ? p.accounts.map((a) => ({ label: a?.label ?? "", username: a?.username ?? "", fields: Array.isArray(a?.fields) ? a.fields : [] }))
    : [{ label: "", username: p.username ?? "", fields: Array.isArray(p.fields) ? p.fields : [] }];
  const logo = cleanLogo(p.logo);
  return {
    kind: VAULT_KINDS.includes(p.kind as VaultKind) ? (p.kind as VaultKind) : "login",
    name: p.name ?? "",
    website: p.website ?? "",
    note: p.note ?? "",
    accounts: accounts.length ? accounts : [{ label: "", username: "", fields: [] }],
    pinned: p.pinned === true,
    ...(p.usedAt ? { usedAt: p.usedAt } : {}),
    ...(logo ? { logo } : {}),
    ...(p.deletedAt ? { deletedAt: p.deletedAt } : {}),
  };
}

export const isExpired = (p: Pick<VaultPlain, "deletedAt">, now = Date.now()) => p.deletedAt !== undefined && now - Date.parse(p.deletedAt) > KEEP_DELETED_DAYS * DAY;
export const daysLeft = (deletedAt: string, now = Date.now()) => Math.max(1, Math.ceil(KEEP_DELETED_DAYS - (now - Date.parse(deletedAt)) / DAY));
export const isOld = (changedAt: string, now = Date.now()) => now - Date.parse(changedAt) > OLD_PASSWORD_DAYS * DAY;

/** The network name and password of a Wi-Fi item. */
export function wifiOf(p: Pick<VaultPlain, "accounts">) {
  const fields = p.accounts[0]?.fields ?? [];
  const ssid = (fields.find((f) => !f.secret && /network|ssid|name/i.test(f.label)) ?? fields.find((f) => !f.secret))?.value || p.accounts[0]?.username || "";
  const password = (fields.find((f) => f.secret && /pass|key/i.test(f.label)) ?? fields.find((f) => f.secret))?.value ?? "";
  return { ssid, password };
}

/** The text phones understand as "join this Wi-Fi". */
export function wifiText(ssid: string, password: string) {
  const esc = (s: string) => s.replace(/[\\;,:"]/g, "\\$&");
  return password ? `WIFI:T:WPA;S:${esc(ssid)};P:${esc(password)};;` : `WIFI:T:nopass;S:${esc(ssid)};;`;
}
