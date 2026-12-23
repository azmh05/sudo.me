"use client";

import { Annoyed, Frown, Laugh, Lock, Meh, NotebookPen, Smile, type LucideIcon } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { saveJournal } from "@/app/actions/planner";
import { formatDay, formatLongDate } from "@/lib/dates";
import type { JournalRow } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FormError } from "../Modal";
import { Box, DetailHead, MainButton, SoftButton } from "../panes/parts";

export const MOODS: { value: number; label: string; icon: LucideIcon; color: string }[] = [
  { value: 1, label: "Rough", icon: Frown, color: "#ff3b30" },
  { value: 2, label: "Low", icon: Annoyed, color: "#ff9500" },
  { value: 3, label: "Okay", icon: Meh, color: "#e0a800" },
  { value: 4, label: "Good", icon: Smile, color: "#34c759" },
  { value: 5, label: "Great", icon: Laugh, color: "#1f9d62" },
];
export const moodLook = (mood: number | null) => MOODS.find((m) => m.value === mood) ?? { label: "", icon: NotebookPen, color: "#af52de" };

/** One day of the journal: read it, or write in it. */
export function JournalDay({ date, entry, encrypted }: { date: string; entry: JournalRow | null; encrypted: boolean }) {
  const [editing, setEditing] = useState(!entry);
  const [state, action, saving] = useActionState(saveJournal, undefined);
  const [mood, setMood] = useState<number | null>(entry?.mood ?? null);
  const [content, setContent] = useState(entry?.content ?? "");
  const look = moodLook(editing ? mood : entry?.mood ?? null);

  useEffect(() => {
    if (state?.ok) setEditing(false);
  }, [state]);

  const head = (
    <DetailHead
      icon={look.icon}
      color={look.color}
      title={formatDay(date)}
      sub={look.label ? `Felt ${look.label.toLowerCase()}` : formatLongDate(date)}
      onEdit={editing ? undefined : () => setEditing(true)}
      editLabel={entry ? "Edit" : "Write"}
    />
  );
  if (!editing) {
    return (
      <>
        {head}
        <Box><p className="whitespace-pre-line px-[18px] py-4 text-[15px] leading-relaxed [overflow-wrap:anywhere]">{entry?.content || <span className="text-muted">Nothing written on this day.</span>}</p></Box>
      </>
    );
  }

  return (
    <form action={action} autoComplete="off">
      {head}
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="mood" value={mood ?? ""} />
      <p className="mb-1.5 mt-4 text-[12.5px] text-muted">How was the day?</p>
      <div className="grid grid-cols-5 gap-1 rounded-xl bg-fill p-1">
        {MOODS.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={mood === m.value}
            onClick={() => setMood(mood === m.value ? null : m.value)}
            className={cn("flex h-14 flex-col items-center justify-center gap-1 rounded-lg text-[12px] transition", mood === m.value ? "bg-surface font-semibold shadow-[var(--shadow)]" : "text-muted hover:text-ink")}
          >
            <m.icon className="size-5" strokeWidth={2} style={{ color: m.color }} />
            {m.label}
          </button>
        ))}
      </div>
      <textarea
        name="content"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={10}
        maxLength={50000}
        aria-label="Journal entry"
        placeholder="What happened today? What are you grateful for? What's on your mind?"
        className="input mt-3 h-auto min-h-56 py-3 text-[15px] leading-relaxed"
      />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="mr-auto flex items-center gap-1.5 text-[12.5px] text-muted">
          <Lock className="size-3.5" /> {encrypted ? "Stored encrypted" : "Add ENCRYPTION_KEY to store entries encrypted"}
        </span>
        {entry && (
          <SoftButton
            onClick={() => {
              setMood(entry.mood);
              setContent(entry.content);
              setEditing(false);
            }}
          >
            Cancel
          </SoftButton>
        )}
        <MainButton type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</MainButton>
      </div>
      <div className="mt-2"><FormError message={state?.error} /></div>
    </form>
  );
}
