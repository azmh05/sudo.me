"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, ExternalLink, Eye, EyeOff, Plus, Star, Trash2, TriangleAlert } from "lucide-react";
import { deleteVaultItem, pinVaultItem, revealVaultField, type VaultItemRow } from "@/app/actions/vault";
import { KEEP_DELETED_DAYS } from "@/lib/vault-items";
import { cn } from "@/lib/utils";
import { BankCard, kindOf, Secret, StrengthLabel, Tile, timeAgo, WifiQr } from "./parts";
import type { VaultTools } from "./VaultManager";

const SHOW_SECONDS = 20;
const CLIPBOARD_SECONDS = 30;

// Copies a secret, then empties the clipboard after CLIPBOARD_SECONDS (if it still holds the same text).
export async function copySecret(text: string) {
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
export const copiedMessage = (label: string) => `${label} copied. Clipboard clears in ${CLIPBOARD_SECONDS} s.`;

function IconBtn({ title, onClick, children }: { title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} className="v-ibtn">
      {children}
    </button>
  );
}

/** Everything about one item: used in the right pane (Mac) and in the pop-up (Widgets). */
export function VaultDetail({ item, category, tools, onDeleted }: { item: VaultItemRow; category?: string; tools: VaultTools; onDeleted?: () => void }) {
  const { handle, flash, refresh, edit, used, onLocked } = tools;
  const [tab, setTab] = useState(0);
  const [shown, setShown] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const timers = useRef<Record<string, number>>({});

  useEffect(() => {
    const t = timers.current;
    return () => Object.values(t).forEach((id) => window.clearTimeout(id));
  }, []);

  const a = Math.min(tab, item.accounts.length - 1);
  const acc = item.accounts[a];
  const login = item.kind === "login";
  const hide = useCallback((k: string) => setShown(({ [k]: _gone, ...rest }) => rest), []);

  // Secrets are named "account-field", e.g. "1-0" is the first field of the second account.
  const fetchValue = async (k: string) => {
    const [x, i] = k.split("-").map(Number);
    const r = await revealVaultField(item.id, x, i);
    if (!handle(r)) {
      if (r.error) flash(r.error);
      return null;
    }
    used(item.id);
    return r.value ?? null;
  };

  const toggle = async (k: string) => {
    if (shown[k] !== undefined) return hide(k);
    const v = await fetchValue(k);
    if (v === null) return;
    setShown((s) => ({ ...s, [k]: v }));
    window.clearTimeout(timers.current[k]);
    timers.current[k] = window.setTimeout(() => hide(k), SHOW_SECONDS * 1000);
  };

  const copy = async (label: string, value: string | null, secretKey?: string) => {
    const v = value ?? (secretKey ? (shown[secretKey] ?? (await fetchValue(secretKey))) : null);
    if (v === null) return;
    try {
      if (secretKey) await copySecret(v);
      else await navigator.clipboard.writeText(v);
      flash(secretKey ? copiedMessage(label) : `${label} copied.`);
    } catch {
      flash("Couldn't copy. Click the page first, then try again.");
    }
  };

  const site = item.website && (/^https?:\/\//i.test(item.website) ? item.website : `https://${item.website}`);
  // The big Copy button: the password, or the first secret there is.
  const passwordAt = acc.fields.findIndex((f) => f.strength !== null);
  const mainAt = passwordAt >= 0 ? passwordAt : acc.fields.findIndex((f) => f.secret);
  const numberAt = acc.fields.findIndex((f) => f.secret && /number/i.test(f.label));

  return (
    <div className="v-detail">
      <div className="flex items-center gap-[15px]">
        <Tile name={item.name} kind={item.kind} size={58} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[23px] font-bold leading-[1.2] tracking-[-0.025em]">{item.name}</h2>
          <p className="truncate text-muted">{category ?? kindOf(item.kind).name}</p>
        </div>
        <button
          type="button"
          className="v-ibtn"
          aria-pressed={item.pinned}
          title={item.pinned ? "Unpin" : "Pin"}
          aria-label={item.pinned ? "Unpin" : "Pin"}
          onClick={async () => {
            const r = await pinVaultItem(item.id, !item.pinned);
            if (handle(r)) await refresh();
            else if (r.error) flash(r.error);
          }}
        >
          <Star style={item.pinned ? { color: "#ff9f0a", fill: "#ff9f0a" } : undefined} />
        </button>
        <button type="button" onClick={() => edit(item)} className="v-btn">Edit</button>
      </div>

      {login && (mainAt >= 0 || site) && (
        <div className="mt-4 flex gap-2">
          {mainAt >= 0 && (
            <button type="button" className="v-btn main min-w-0 flex-1" onClick={() => void copy(acc.fields[mainAt].label, null, `${a}-${mainAt}`)}>
              <Copy className="shrink-0" /> <span className="truncate">Copy {acc.fields[mainAt].label.toLowerCase()}</span>
            </button>
          )}
          {site && (
            <a href={site} target="_blank" rel="noreferrer noopener" className="v-btn min-w-0 flex-1" onClick={() => used(item.id)}>
              <ExternalLink /> Open website
            </a>
          )}
        </div>
      )}

      {(item.accounts.length > 1 || (login && acc.label)) && (
        <div className="mt-4 flex items-center gap-2">
          <div role="tablist" aria-label="Accounts" className="v-seg">
            {item.accounts.map((x, i) => (
              <button key={i} type="button" role="tab" aria-selected={i === a} onClick={() => setTab(i)}>
                {x.label || `Account ${i + 1}`}
              </button>
            ))}
          </div>
          {login && (
            <IconBtn title="Add another account" onClick={() => edit(item, { addAccount: true })}><Plus /></IconBtn>
          )}
        </div>
      )}

      {item.kind === "card" && (
        <div className="mx-auto mb-5 mt-5 max-w-[360px]">
          <BankCard item={item} number={numberAt >= 0 ? shown[`${a}-${numberAt}`] : undefined} />
        </div>
      )}
      {item.kind === "wifi" && (
        <div className="v-box !mt-[18px] flex items-center gap-[18px] p-4">
          <WifiQr item={item} size={132} onLocked={onLocked} />
          <div>
            <p className="text-[16px] font-semibold">Scan to join</p>
            <p className="mt-1 text-muted">Point a phone camera here and tap Join. No need to read out the password.</p>
          </div>
        </div>
      )}

      {(acc.username || acc.fields.length > 0 || (login && item.website)) && (
        <div className="v-box">
          {acc.username && (
            <Row label="Username">
              <span className="val">{acc.username}</span>
              <IconBtn title="Copy username" onClick={() => void copy("Username", acc.username)}><Copy /></IconBtn>
            </Row>
          )}
          {acc.fields.map((f, i) => {
            const k = `${a}-${i}`;
            const value = shown[k];
            return (
              <Row key={k} label={f.label}>
                {f.secret ? (
                  <>
                    {value !== undefined ? (
                      <span className="val"><Secret text={value} /> <span className="whitespace-nowrap text-[12px] text-faint">hides in {SHOW_SECONDS} s</span></span>
                    ) : (
                      <span className="val v-dots" aria-label="Hidden">••••••••</span>
                    )}
                    {f.strength && value === undefined && <StrengthLabel value={f.strength} />}
                    <IconBtn title={value !== undefined ? `Hide ${f.label}` : `Show ${f.label}`} onClick={() => void toggle(k)}>{value !== undefined ? <EyeOff /> : <Eye />}</IconBtn>
                    <IconBtn title={`Copy ${f.label}`} onClick={() => void copy(f.label, null, k)}><Copy /></IconBtn>
                  </>
                ) : (
                  <>
                    <span className="val whitespace-pre-wrap">{f.value}</span>
                    <IconBtn title={`Copy ${f.label}`} onClick={() => void copy(f.label, f.value)}><Copy /></IconBtn>
                  </>
                )}
              </Row>
            );
          })}
          {item.website && (
            <Row label="Website">
              <a href={site || undefined} target="_blank" rel="noreferrer noopener" className="val text-accent">{item.website}</a>
            </Row>
          )}
        </div>
      )}

      {item.problem && (
        <div className="v-alert">
          <TriangleAlert />
          <span>{item.problem === "weak" ? "This password is weak and easy to guess." : "This password hasn't been changed for over a year."}</span>
          <button type="button" className="v-btn" onClick={() => edit(item, { makePassword: true })}>Make a new one</button>
        </div>
      )}

      {item.note && (
        <div className="v-box px-3.5 py-3">
          <p className="text-[12.5px] text-muted">Note</p>
          <p className="mt-0.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{item.note}</p>
        </div>
      )}

      <div className={cn("mt-4 flex flex-wrap items-center gap-2 text-[12.5px]", !confirmDelete && "justify-between")}>
        {confirmDelete ? (
          <>
            <span className="mr-auto text-[13.5px]">Delete this item? You can put it back for {KEEP_DELETED_DAYS} days.</span>
            <button type="button" className="v-btn" onClick={() => setConfirmDelete(false)}>Cancel</button>
            <button
              type="button"
              className="v-btn bad"
              onClick={async () => {
                const r = await deleteVaultItem(item.id);
                if (handle(r)) {
                  onDeleted?.();
                  flash("Moved to Recently deleted.");
                  await refresh();
                } else if (r.error) flash(r.error);
              }}
            >
              Yes, delete
            </button>
          </>
        ) : (
          <>
            <span className="text-muted">Changed: {timeAgo(item.updatedAt).toLowerCase()}</span>
            <button type="button" className="v-btn bad" onClick={() => setConfirmDelete(true)}><Trash2 /> Delete</button>
          </>
        )}
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="v-f">
      <span className="l">{label}</span>
      {children}
    </div>
  );
}
