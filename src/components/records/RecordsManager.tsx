"use client";

import {
  AlertTriangle,
  Bell,
  Briefcase,
  CalendarDays,
  CarFront,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderLock,
  GraduationCap,
  HeartPulse,
  Landmark,
  Package,
  Paperclip,
  Plus,
  ShieldCheck,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from "react";
import { deleteRecord, deleteRecordFile, revealRecordNumber, saveRecord, uploadRecordFile } from "@/app/actions/records";
import { formatDay, todayISO } from "@/lib/dates";
import { expiryInfo } from "@/lib/schedule";
import {
  RECORD_CATEGORY_HINT,
  RECORD_CATEGORY_LABEL,
  type ActionResult,
  type RecordCategoryKey,
  type RecordFileRow,
  type RecordRow,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { ConfirmDelete, FormError, Modal } from "../Modal";
import { Box, DetailHead, Field, IconButton, MainButton, NoteBox, Notice, Pill, Ring, SectionTitle, dueTone } from "../panes/parts";
import { NumberWidget, PanesPage, RingRow, useOpenItem, Widget, WidgetIcons, type PaneItem } from "../panes/PanesPage";
import { useOpenNewFromUrl } from "@/lib/use-open-new";

const ICON: Record<RecordCategoryKey, LucideIcon> = {
  IDENTITY: UserRound,
  VEHICLE: CarFront,
  INSURANCE: ShieldCheck,
  EDUCATION: GraduationCap,
  FINANCE: Landmark,
  WORK: Briefcase,
  HEALTH: HeartPulse,
  PURCHASE: Package,
  OTHER: FileText,
};
const COLOR: Record<RecordCategoryKey, string> = {
  IDENTITY: "#007aff",
  VEHICLE: "#30b0c7",
  INSURANCE: "#34c759",
  EDUCATION: "#af52de",
  FINANCE: "#e0a800",
  WORK: "#ff9500",
  HEALTH: "#ff2d55",
  PURCHASE: "#5856d6",
  OTHER: "#8e8e93",
};
const ORDER = Object.keys(RECORD_CATEGORY_LABEL) as RecordCategoryKey[];

type Open = { mode: "new" } | { mode: "edit"; id: number } | null;

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const needsAttention = (r: RecordRow) => r.expiryDate !== null && expiryInfo(r.expiryDate, r.remindDays).tone !== "later";

export function RecordsManager({ records, keyReady }: { records: RecordRow[]; keyReady: boolean }) {
  const [open, setOpen] = useState<Open>(null);
  // A new record opens straight away, so you can add its files.
  const router = useRouter();
  const close = useCallback(() => setOpen(null), []);
  const created = useCallback((id: number) => {
    setOpen(null);
    router.push(`/records?item=${id}`, { scroll: false });
  }, [router]);
  useOpenNewFromUrl(() => setOpen({ mode: "new" }));

  const attention = records.filter(needsAttention).sort((a, b) => a.expiryDate!.localeCompare(b.expiryDate!));
  const recent = [...records].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 8).map((r) => r.id);
  const files = records.reduce((n, r) => n + r.files.length, 0);
  const editing = open?.mode === "edit" ? records.find((r) => r.id === open.id) : undefined;

  const items: PaneItem[] = records.map((r) => {
    const expiry = r.expiryDate ? expiryInfo(r.expiryDate, r.remindDays) : null;
    return {
      id: String(r.id),
      title: r.title,
      sub: r.expiryDate ? `${expiry!.tone === "overdue" ? "Expired" : "Expires"} ${formatDay(r.expiryDate)}` : RECORD_CATEGORY_LABEL[r.category],
      find: [r.issuer, r.note, RECORD_CATEGORY_LABEL[r.category]].filter(Boolean).join(" "),
      icon: ICON[r.category],
      color: COLOR[r.category],
      right:
        expiry && expiry.tone !== "later" ? (
          <Pill tone={dueTone(expiry.tone)}>{expiry.days < 0 ? "Expired" : expiry.days === 0 ? "Today" : `${expiry.days} day${expiry.days === 1 ? "" : "s"}`}</Pill>
        ) : r.files.length ? (
          <span className="flex items-center gap-1 text-[12.5px] tabular-nums text-muted group-data-[on]:text-white">
            <Paperclip className="size-[13px]" /> {r.files.length}
          </span>
        ) : null,
      views: ["all", r.category, ...(needsAttention(r) ? ["soon"] : []), ...(r.expiryDate ? ["dated"] : []), ...(recent.includes(r.id) ? ["recent"] : [])],
      detail: () => <RecordDetail record={r} keyReady={keyReady} onEdit={() => setOpen({ mode: "edit", id: r.id })} />,
    };
  });

  return (
    <>
      <PanesPage
        title="Records"
        status={attention.length > 0 ? <Pill tone="warn">{attention.length} to renew</Pill> : !keyReady && <Pill tone="warn" icon={AlertTriangle}>Encryption isn&apos;t set up</Pill>}
        actions={
          <MainButton onClick={() => setOpen({ mode: "new" })}>
            <Plus /> Add record
          </MainButton>
        }
        find="Search records"
        view="all"
        tiles={[
          { id: "all", label: "All", icon: FolderLock, color: "#007aff", empty: "No records yet. Add your IC, driving licence, certificates or insurance." },
          { id: "soon", label: "Expiring", icon: Bell, color: "#ff9500", empty: "Nothing to renew." },
          { id: "recent", label: "Recent", icon: Clock, color: "#30b0c7" },
          { id: "dated", label: "With expiry", icon: CalendarDays, color: "#ff3b30" },
        ]}
        groups={[
          {
            title: "Categories",
            views: ORDER.filter((c) => c !== "OTHER" || records.some((r) => r.category === c)).map((c) => ({
              id: c,
              label: RECORD_CATEGORY_LABEL[c],
              icon: ICON[c],
              color: COLOR[c],
              empty: `Nothing here yet: ${RECORD_CATEGORY_HINT[c]}.`,
            })),
          },
        ]}
        items={items}
        widgets={
          <>
            <Widget wide icon={Clock} title="Recent" color="var(--teal)" right="Tap to open">
              <WidgetIcons ids={recent.slice(0, 4).map(String)} empty="Records you add show here." />
            </Widget>
            <RenewWidget record={attention[0]} />
            <NumberWidget icon={FolderLock} title="All records" color="var(--accent)" value={records.length} hint={`${files} file${files === 1 ? "" : "s"}, stored encrypted`} />
          </>
        }
      />

      <Modal open={open !== null} onClose={close} title={open?.mode === "new" ? "New record" : "Edit record"}>
        {open?.mode === "new" && <RecordForm onSaved={created} onDone={close} />}
        {editing && <RecordForm record={editing} onDone={close} />}
      </Modal>
    </>
  );
}

function RenewWidget({ record: r }: { record?: RecordRow }) {
  const open = useOpenItem();
  if (!r) {
    return (
      <Widget icon={Bell} title="Renew soon" color="var(--positive)">
        <p className="mt-3.5 text-muted">Nothing to renew. Records close to their expiry date show here.</p>
      </Widget>
    );
  }
  const { days } = expiryInfo(r.expiryDate!, r.remindDays);
  return (
    <Widget icon={Bell} title="Renew soon" color="var(--warning)" onClick={() => open(String(r.id))}>
      <RingRow ring={<Ring value={(Math.max(0, days) / Math.max(1, r.remindDays)) * 100} color={days < 0 ? "#ff3b30" : "#ff9500"}>{Math.abs(days)}</Ring>} title={r.title}>
        {days < 0 ? "days ago" : "days left"}
        <br />
        {formatDay(r.expiryDate!)}
      </RingRow>
    </Widget>
  );
}

function RecordDetail({ record: r, keyReady, onEdit }: { record: RecordRow; keyReady: boolean; onEdit: () => void }) {
  const expiry = r.expiryDate ? expiryInfo(r.expiryDate, r.remindDays) : null;
  return (
    <>
      <DetailHead icon={ICON[r.category]} color={COLOR[r.category]} title={r.title} sub={RECORD_CATEGORY_LABEL[r.category]} onEdit={onEdit} />
      {expiry && expiry.tone !== "later" && <Notice icon={AlertTriangle}>{expiry.label}. Time to renew.</Notice>}
      <Box>
        {r.hasNumber && <NumberReveal record={r} />}
        <Field label="Issued by">{r.issuer}</Field>
        <Field label="Issue date">{r.issueDate && formatDay(r.issueDate)}</Field>
        <Field label="Expiry date">{r.expiryDate ? formatDay(r.expiryDate) : "No expiry"}</Field>
        {r.expiryDate && <Field label="Remind me">{r.remindDays === 1 ? "1 day" : `${r.remindDays} days`} before</Field>}
      </Box>
      <NoteBox>{r.note}</NoteBox>
      <FilesSection record={r} keyReady={keyReady} />
      <p className="mt-3.5 text-[12.5px] text-muted">
        Stored encrypted on your laptop · updated{" "}
        {new Intl.DateTimeFormat("en-MY", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(r.updatedAt))}
      </p>
    </>
  );
}

function NumberReveal({ record }: { record: RecordRow }) {
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  // Hide the number again after 30 seconds.
  useEffect(() => {
    if (!value) return;
    const t = setTimeout(() => setValue(null), 30_000);
    return () => clearTimeout(t);
  }, [value]);

  const show = () =>
    start(async () => {
      const r = await revealRecordNumber(record.id);
      if (r?.ok && r.value) {
        setValue(r.value);
        setError(undefined);
      } else setError(r?.error);
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value!);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Copy isn't available here. Select the number and copy it manually.");
    }
  };

  return (
    <>
      <Field
        label="Number"
        action={
          <>
            {value && <IconButton label={copied ? "Copied" : "Copy number"} onClick={copy}>{copied ? <Check /> : <Copy />}</IconButton>}
            <IconButton label={value ? "Hide number" : "Show number"} disabled={pending} onClick={() => (value ? setValue(null) : show())}>{value ? <EyeOff /> : <Eye />}</IconButton>
          </>
        }
      >
        {value ? <span className="select-all font-mono text-[14.5px] tracking-wide">{value}</span> : <><span className="tracking-[0.16em] text-muted">••••••</span> {record.numberLast4}</>}
      </Field>
      {error && <p className="px-3.5 pb-2 text-[12.5px] text-negative">{error}</p>}
    </>
  );
}

function FilesSection({ record, keyReady }: { record: RecordRow; keyReady: boolean }) {
  const [state, action, uploading] = useActionState(uploadRecordFile, undefined);
  const [inputKey, setInputKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) setInputKey((k) => k + 1);
  }, [state]);

  return (
    <>
      <SectionTitle>Files</SectionTitle>
      <Box className="!mt-1.5 divide-y divide-line">
        {record.files.map((f) => <FileLine key={f.id} file={f} />)}
        <form ref={formRef} action={action}>
          <input type="hidden" name="recordId" value={record.id} />
          <label
            className={cn(
              "flex min-h-[50px] cursor-pointer items-center gap-2 px-3.5 font-medium text-accent hover:bg-fill",
              (!keyReady || uploading) && "pointer-events-none opacity-60",
            )}
          >
            <Paperclip className="size-[18px]" strokeWidth={1.8} />
            {uploading ? "Encrypting & uploading…" : "Attach a PDF or photo (max 8 MB)"}
            <input
              key={inputKey}
              type="file"
              name="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={!keyReady || uploading}
              onChange={(e) => e.currentTarget.files?.length && formRef.current?.requestSubmit()}
            />
          </label>
        </form>
      </Box>
      {!keyReady && (
        <p className="mt-2 text-[12.5px] text-warning">
          Document numbers and files need an <code>ENCRYPTION_KEY</code> in your <code>.env</code> file (see README).
        </p>
      )}
      <div className="mt-2">
        <FormError message={state?.error} />
      </div>
    </>
  );
}

function FileLine({ file: f }: { file: RecordFileRow }) {
  const [pending, start] = useTransition();
  const url = `/api/files/${f.id}`;

  return (
    <div className="flex min-h-[54px] items-center gap-3 py-2 pl-3.5 pr-2">
      {f.mimeType.startsWith("image/") ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-[38px] w-8 shrink-0 rounded-md object-cover" />
      ) : (
        <span className="grid h-[38px] w-8 shrink-0 place-items-center rounded-md bg-fill text-accent">
          <FileText className="size-[18px]" strokeWidth={1.8} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{f.name}</span>
        <span className="block text-[12.5px] text-muted">{formatBytes(f.size)} · {formatDay(todayISO(new Date(f.createdAt)))}</span>
      </span>
      <a href={url} target="_blank" rel="noopener noreferrer" className="btn-ghost h-8 px-2" aria-label={`Open ${f.name}`} title="Open"><Eye className="size-4" /></a>
      <a href={`${url}?download=1`} className="btn-ghost h-8 px-2" aria-label={`Download ${f.name}`} title="Download"><Download className="size-4" /></a>
      <IconButton label={`Delete ${f.name}`} disabled={pending} onClick={() => confirm(`Delete ${f.name}?`) && start(async () => void (await deleteRecordFile(f.id)))}><X /></IconButton>
    </div>
  );
}

function RecordForm({ record, onSaved, onDone }: { record?: RecordRow; onSaved?: (id: number) => void; onDone: () => void }) {
  const [state, action, saving] = useActionState(saveRecord, undefined);
  const [category, setCategory] = useState<RecordCategoryKey>(record?.category ?? "IDENTITY");
  const [result, setResult] = useState<ActionResult>();
  const [busy, start] = useTransition();

  const handled = useRef<ActionResult>(undefined);
  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    if (!record && state.id && onSaved) onSaved(state.id);
    else onDone();
  }, [state, record, onSaved, onDone]);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      {record && <input type="hidden" name="id" value={record.id} />}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="title" className="label">Title</label>
          <input id="title" name="title" autoComplete="off" defaultValue={record?.title ?? ""} maxLength={100} placeholder="e.g. MyKad (IC)" className="input" required autoFocus={!record} />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="category" className="label">Category</label>
          <select id="category" name="category" value={category} onChange={(e) => setCategory(e.target.value as RecordCategoryKey)} className="input">
            {ORDER.map((c) => <option key={c} value={c}>{RECORD_CATEGORY_LABEL[c]}</option>)}
          </select>
        </div>
      </div>
      <p className="-mt-2 text-[12px] text-muted">{RECORD_CATEGORY_HINT[category]}</p>

      <div>
        <label htmlFor="number" className="label">Document number (optional · encrypted)</label>
        <input
          id="number"
          name="number"
          autoComplete="off"
          maxLength={100}
          placeholder={record?.hasNumber ? `Saved (ends ${record.numberLast4 ?? "…"}) — type to replace` : "e.g. IC or policy number"}
          className="input font-mono"
        />
        {record?.hasNumber && (
          <label className="mt-2 flex items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" name="clearNumber" className="size-4 accent-[var(--accent)]" /> Remove saved number
          </label>
        )}
      </div>

      <div>
        <label htmlFor="issuer" className="label">Issued by (optional)</label>
        <input id="issuer" name="issuer" autoComplete="off" defaultValue={record?.issuer ?? ""} maxLength={100} placeholder="e.g. JPN, JPJ, university, insurer" className="input" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="issueDate" className="label">Issue date</label>
          <input id="issueDate" name="issueDate" type="date" defaultValue={record?.issueDate ?? ""} className="input" />
        </div>
        <div>
          <label htmlFor="expiryDate" className="label">Expiry date</label>
          <input id="expiryDate" name="expiryDate" type="date" defaultValue={record?.expiryDate ?? ""} className="input" />
        </div>
      </div>

      <div>
        <label htmlFor="remindDays" className="label">Remind me before expiry</label>
        <select id="remindDays" name="remindDays" defaultValue={String(record?.remindDays ?? 30)} className="input">
          {[1, 3, 7, 14, 30, 60, 90].map((d) => <option key={d} value={d}>{d === 1 ? "1 day" : `${d} days`} before</option>)}
        </select>
      </div>

      <div>
        <label htmlFor="note" className="label">Notes (optional)</label>
        <textarea id="note" name="note" defaultValue={record?.note ?? ""} maxLength={5000} rows={3} placeholder="e.g. Renew at UTC; original kept in the blue file" className="input h-auto py-2.5" />
      </div>

      <FormError message={state?.error ?? result?.error} />

      <div className="flex items-center gap-2">
        {record && (
          <ConfirmDelete
            pending={busy}
            onConfirm={() =>
              start(async () => {
                const r = await deleteRecord(record.id);
                if (r?.ok) onDone();
                else setResult(r);
              })
            }
          />
        )}
        <button type="submit" disabled={saving || busy} className="btn-primary ml-auto min-w-28">
          {saving ? "Saving…" : record ? "Save changes" : "Create record"}
        </button>
      </div>
      {!record && <p className="text-[12px] text-muted">After creating it, you can upload scans or photos.</p>}
    </form>
  );
}
