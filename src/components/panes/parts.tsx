"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { Download, Eye, FileText, ImageIcon, Paperclip, X, type LucideIcon } from "lucide-react";
import { deleteAttachment, uploadAttachment } from "@/app/actions/attachments";
import type { AttachmentRow, AttachmentTarget } from "@/lib/attachments";
import { cn } from "@/lib/utils";
import { fileSize } from "../Attachments";

// Small building blocks shared by every page: icon tiles, rings, pills and the boxes in an item's details.

/** Coloured rounded icon, like an app icon. Shows a picture (`art`), an icon, or the first letter. */
export function Tile({ icon: Icon, color, art, title = "", size = 36 }: { icon?: LucideIcon; color?: string; art?: string | null; title?: string; size?: number }) {
  if (art) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={art} alt="" loading="lazy" className="shrink-0 rounded-[18%] object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-[24%] font-bold text-white shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)] [background-image:linear-gradient(rgb(255_255_255/0.18),rgb(0_0_0/0.1))]"
      style={{ width: size, height: size, fontSize: size * 0.44, backgroundColor: color ?? "#8e8e93" }}
    >
      {Icon ? <Icon style={{ width: size * 0.52, height: size * 0.52 }} strokeWidth={2} /> : title.charAt(0).toUpperCase()}
    </span>
  );
}

/** Progress ring. `value` is 0 to 100. */
export function Ring({ value, size = 84, width = 9, color, children }: { value: number; size?: number; width?: number; color: string; children?: React.ReactNode }) {
  const r = (size - width) / 2;
  const len = 2 * Math.PI * r;
  const part = Math.max(0, Math.min(100, value)) / 100;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={width} className="stroke-fill group-data-[on]:stroke-white/30" />
        {part > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${len * part} ${len}`} />}
      </svg>
      {children !== undefined && <b className="font-bold tabular-nums" style={{ fontSize: size * 0.22 }}>{children}</b>}
    </span>
  );
}

const PILL = { ok: "bg-positive/13 text-positive", warn: "bg-warning/13 text-warning", bad: "bg-negative/12 text-negative", plain: "bg-fill text-muted" };
export type PillTone = keyof typeof PILL;
export function Pill({ tone = "plain", icon: Icon, children }: { tone?: PillTone; icon?: LucideIcon; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-[9px] py-[3px] text-[12px] font-semibold tabular-nums group-data-[on]:bg-white/20 group-data-[on]:text-white", PILL[tone])}>
      {Icon && <Icon className="size-[13px]" strokeWidth={2.4} />}
      {children}
    </span>
  );
}
export const dueTone = (tone: "overdue" | "soon" | "later"): PillTone => (tone === "overdue" ? "bad" : tone === "soon" ? "warn" : "plain");

/** Money or a number at the end of a list row. */
export function Amount({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("shrink-0 whitespace-nowrap text-[13.5px] font-medium tabular-nums group-data-[on]:text-white", className)}>{children}</span>;
}

export function Bar({ value, color, className }: { value: number; color?: string; className?: string }) {
  return (
    <span className={cn("block h-[7px] w-full overflow-hidden rounded-full bg-fill", className)}>
      <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color ?? "var(--accent)" }} />
    </span>
  );
}

// ---------- An item's details ----------

export function DetailHead({ lead, icon, color, art, title, sub, onEdit, editLabel = "Edit", right }: { lead?: React.ReactNode; icon?: LucideIcon; color?: string; art?: string | null; title: string; sub?: React.ReactNode; onEdit?: () => void; editLabel?: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-[15px]">
      {lead ?? <Tile icon={icon} color={color} art={art} title={title} size={58} />}
      <div className="min-w-0 flex-1">
        <h2 className="text-[23px] font-bold leading-[1.2] tracking-[-0.025em] [overflow-wrap:anywhere]">{title}</h2>
        {sub && <div className="text-muted">{sub}</div>}
      </div>
      {right}
      {onEdit && <SoftButton onClick={onEdit}>{editLabel}</SoftButton>}
    </div>
  );
}

const BTN = "inline-flex h-[34px] shrink-0 items-center justify-center gap-[7px] whitespace-nowrap rounded-[9px] px-3.5 text-[13.5px] font-medium transition disabled:opacity-60 widgets:rounded-full [&_svg]:size-4";
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement>;
export function SoftButton({ className, ...p }: BtnProps) {
  return <button type="button" {...p} className={cn(BTN, "bg-fill hover:brightness-95 dark:hover:brightness-125", className)} />;
}
export function MainButton({ className, ...p }: BtnProps) {
  return <button type="button" {...p} className={cn(BTN, "bg-accent text-accent-ink hover:opacity-90", className)} />;
}
export function IconButton({ label, className, ...p }: BtnProps & { label: string }) {
  return <button type="button" aria-label={label} title={label} {...p} className={cn(ICON_BTN, className)} />;
}
const ICON_BTN = "grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-fill hover:text-ink [&_svg]:size-4";

/** A row of buttons that share the width. */
export function Actions({ children }: { children: React.ReactNode }) {
  return <div className="my-4 flex flex-wrap gap-2 [&>*]:flex-1">{children}</div>;
}

export function Box({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("detail-box mt-3 overflow-hidden", className)}>{children}</div>;
}

/** Label on the left, value on the right. Hidden when there's no value. */
export function Field({ label, children, action }: { label: string; children: React.ReactNode; action?: React.ReactNode }) {
  if (children === null || children === undefined || children === false || children === "") return null;
  return (
    <div className="flex min-h-[50px] items-center gap-2 border-line py-[7px] pl-3.5 pr-2 [&+&]:border-t">
      <span className="w-[104px] shrink-0 text-[13px] text-muted">{label}</span>
      <span className="min-w-0 flex-1 whitespace-pre-line [overflow-wrap:anywhere]">{children}</span>
      {action}
    </div>
  );
}

/** The big figure at the top of an item, with an optional ring or badge beside it. */
export function Figure({ label, value, sub, left, right, children }: { label?: string; value: React.ReactNode; sub?: React.ReactNode; left?: React.ReactNode; right?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <Box>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-[18px]">
        {left}
        <div className="min-w-0 flex-1">
          {label && <div className="text-[12.5px] text-muted">{label}</div>}
          <div className="text-[29px] font-bold leading-[1.15] tracking-[-0.03em] tabular-nums">{value}</div>
          {sub && <div className="text-muted">{sub}</div>}
          {children && <div className="mt-2">{children}</div>}
        </div>
        {right}
      </div>
    </Box>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mt-5 flex items-center justify-between px-0.5 text-[12px] font-semibold text-muted">
      <h3>{children}</h3>
      {action}
    </div>
  );
}

export type HistoryRow = { id: React.Key; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode; below?: React.ReactNode };
export function History({ rows }: { rows: HistoryRow[] }) {
  if (!rows.length) return null;
  return (
    <Box className="!mt-1.5">
      {rows.map((r) => (
        <div key={r.id} className="border-line px-3.5 py-2.5 [&+&]:border-t">
          <div className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{r.title}</span>
              {r.sub && <span className="block text-[12.5px] text-muted">{r.sub}</span>}
            </span>
            {r.right}
          </div>
          {r.below}
        </div>
      ))}
    </Box>
  );
}

export function NoteBox({ label = "Note", children }: { label?: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <Box>
      <div className="px-3.5 py-3">
        <div className="text-[12.5px] text-muted">{label}</div>
        <div className="mt-0.5 whitespace-pre-line [overflow-wrap:anywhere]">{children}</div>
      </div>
    </Box>
  );
}

export function Notice({ icon: Icon, children, action }: { icon: LucideIcon; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-warning/12 py-2.5 pl-3.5 pr-2.5 text-[13.5px]">
      <Icon className="size-[18px] shrink-0 text-warning" strokeWidth={2} />
      <span className="flex-1">{children}</span>
      {action}
    </div>
  );
}

// ---------- Files ----------

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

/** Files kept with an item: open, download, remove, and add a new one. */
export function FileBox({ title = "Files", target, id, files, readOnly }: { title?: string; target: AttachmentTarget; id: number; files: AttachmentRow[]; readOnly?: boolean }) {
  const [state, action, uploading] = useActionState(uploadAttachment, undefined);
  const [removing, startRemove] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state?.ok && input.current) input.current.value = "";
  }, [state]);
  if (readOnly && !files.length) return null;

  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <Box className="!mt-1.5 divide-y divide-line">
        {files.map((f) => {
          const url = `/api/attachments/${f.id}`;
          const Icon = f.mimeType === "application/pdf" ? FileText : ImageIcon;
          return (
            <div key={f.id} className="flex min-h-[54px] items-center gap-3 py-2 pl-3.5 pr-2">
              <span className="grid h-[38px] w-8 shrink-0 place-items-center rounded-md bg-fill text-accent">
                <Icon className="size-[18px]" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{f.name}</span>
                <span className="block text-[12.5px] text-muted">{f.mimeType === "application/pdf" ? "PDF" : "Photo"} · {fileSize(f.size)}</span>
              </span>
              <a href={url} target="_blank" rel="noreferrer" className={ICON_BTN} aria-label={`Open ${f.name}`} title="Open"><Eye /></a>
              <a href={url} download={f.name} className={ICON_BTN} aria-label={`Download ${f.name}`} title="Download"><Download /></a>
              {!readOnly && (
                <IconButton
                  label={`Remove ${f.name}`}
                  disabled={removing}
                  onClick={() => confirm(`Remove ${f.name}?`) && startRemove(async () => void (await deleteAttachment(f.id)))}
                >
                  <X />
                </IconButton>
              )}
            </div>
          );
        })}
        {!readOnly && (
          <form ref={form} action={action}>
            <input type="hidden" name="target" value={target} />
            <input type="hidden" name="id" value={id} />
            <label className={cn("flex min-h-[50px] cursor-pointer items-center gap-2 px-3.5 font-medium text-accent hover:bg-fill", uploading && "pointer-events-none opacity-60")}>
              <Paperclip className="size-[18px]" strokeWidth={1.8} />
              {uploading ? "Uploading…" : "Attach a file"}
              <input ref={input} type="file" name="file" accept={ACCEPT} className="sr-only" onChange={() => form.current?.requestSubmit()} />
            </label>
          </form>
        )}
      </Box>
      {state?.error && <p className="mt-1.5 text-[12.5px] text-negative">{state.error}</p>}
    </>
  );
}
