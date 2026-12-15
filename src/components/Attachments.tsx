"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Paperclip, Plus, Upload, X } from "lucide-react";
import { deleteAttachment, uploadAttachment } from "@/app/actions/attachments";
import type { AttachmentRow, AttachmentTarget } from "@/lib/attachments";
import { cn } from "@/lib/utils";

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

export function fileSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Small chips for files already attached, plus an "Attach file" chip that uploads straight away.
export function Attachments({
  target,
  id,
  files,
  canAdd = true,
  className,
}: {
  target: AttachmentTarget;
  id: number;
  files: AttachmentRow[];
  canAdd?: boolean;
  className?: string;
}) {
  const [state, action, uploading] = useActionState(uploadAttachment, undefined);
  const [removing, startRemove] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state?.ok && input.current) input.current.value = "";
  }, [state]);

  const chip = "inline-flex h-7 max-w-[220px] items-center gap-1.5 rounded-lg border border-line px-2 text-[12px] text-muted";

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {files.map((f) => (
        <span key={f.id} className={chip}>
          <Paperclip className="size-3.5 shrink-0" strokeWidth={1.75} />
          <a href={`/api/attachments/${f.id}`} target="_blank" rel="noreferrer" className="truncate hover:text-ink" title={`${f.name} · ${fileSize(f.size)}`}>
            {f.name}
          </a>
          <button
            type="button"
            aria-label={`Remove ${f.name}`}
            disabled={removing}
            onClick={() => confirm(`Remove ${f.name}?`) && startRemove(async () => void (await deleteAttachment(f.id)))}
            className="-mr-0.5 shrink-0 hover:text-negative"
          >
            <X className="size-3.5" />
          </button>
        </span>
      ))}
      {canAdd && (
        <form ref={form} action={action}>
          <input type="hidden" name="target" value={target} />
          <input type="hidden" name="id" value={id} />
          <label className={cn(chip, "cursor-pointer border-dashed text-faint hover:text-ink", uploading && "pointer-events-none opacity-60")}>
            <Plus className="size-3.5" strokeWidth={1.75} />
            {uploading ? "Uploading…" : "Attach file"}
            <input ref={input} type="file" name="file" accept={ACCEPT} className="sr-only" onChange={() => form.current?.requestSubmit()} />
          </label>
        </form>
      )}
      {state?.error && <span className="text-[12px] text-negative">{state.error}</span>}
    </div>
  );
}

// A drop area inside a form (e.g. "Mark paid"). The file is sent with the form as `name`.
export function FileDrop({ name = "receipt", label = "Receipt (optional)" }: { name?: string; label?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const take = (f: File | undefined) => {
    if (!f || !input.current) return;
    const dt = new DataTransfer();
    dt.items.add(f);
    input.current.files = dt.files;
    setFile(f);
  };

  return (
    <div>
      <span className="label">{label}</span>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files[0]);
        }}
        className={cn(
          "flex cursor-pointer items-center gap-3 rounded-[10px] border-[1.5px] border-dashed border-line p-4 text-[13px] text-muted transition-colors hover:text-ink",
          over && "border-ink text-ink",
        )}
      >
        <Upload className="size-[18px] shrink-0" strokeWidth={1.6} />
        <span>
          Drop a PDF or photo here, or <u className="text-ink">choose a file</u>
          <span className="block text-[12px] text-faint">PDF, JPG or PNG · up to 8 MB · kept encrypted</span>
        </span>
        <input ref={input} type="file" name={name} accept={ACCEPT} className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </label>
      {file && (
        <div className="mt-2 flex items-center gap-2.5 rounded-[9px] border border-line px-3 py-2 text-[13px]">
          <span className="grid h-7 w-8 place-items-center rounded-md bg-negative/15 text-[9.5px] font-semibold text-negative">
            {file.type === "application/pdf" ? "PDF" : "IMG"}
          </span>
          <span className="min-w-0 flex-1 truncate">{file.name}</span>
          <span className="text-[12px] text-faint">{fileSize(file.size)}</span>
          <button
            type="button"
            aria-label="Remove file"
            onClick={() => {
              if (input.current) input.current.value = "";
              setFile(null);
            }}
            className="text-muted hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
