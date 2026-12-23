"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, Play, Search, X } from "lucide-react";
import { suggestMusic } from "@/app/actions/music";
import { thumbOf, type Track } from "@/lib/music-types";
import { cn } from "@/lib/utils";

// Search box with suggestions while you type:
//   1. your recent searches   2. saved songs that match   3. YouTube's suggested words
// None of these use the daily search limit. Only pressing Search (or picking a suggestion) does.

const RECENT_KEY = "music_recent";
const MAX_RECENT = 8;

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}
function writeRecent(list: string[]) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
}
export function rememberSearch(text: string) {
  const t = text.trim();
  if (!t) return;
  writeRecent([t, ...readRecent().filter((x) => x.toLowerCase() !== t.toLowerCase())]);
}

type Item =
  | { kind: "recent"; text: string }
  | { kind: "saved"; track: Track }
  | { kind: "word"; text: string };

export function SearchSuggest({
  value,
  onChange,
  onSearch,
  onPlaySaved,
  saved,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  onSearch: (text: string) => void;
  onPlaySaved: (t: Track) => void;
  saved: Track[];
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [recent, setRecent] = useState<string[]>([]);
  const [words, setWords] = useState<string[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);
  const reqRef = useRef(0);

  useEffect(() => setRecent(readRecent()), [open]);

  // Ask YouTube for words a moment after you stop typing.
  const q = value.trim().toLowerCase();
  useEffect(() => {
    if (!open || !q) return setWords([]);
    const id = ++reqRef.current;
    const t = window.setTimeout(async () => {
      const r = await suggestMusic(q).catch(() => []);
      if (id === reqRef.current) setWords(r);
    }, 200);
    return () => window.clearTimeout(t);
  }, [q, open]);

  // Close when clicking somewhere else.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const recentItems = recent.filter((r) => !q || r.toLowerCase().includes(q)).slice(0, q ? 3 : MAX_RECENT);
  const savedItems = q
    ? saved.filter((t) => t.title.toLowerCase().includes(q) || t.channel.toLowerCase().includes(q)).slice(0, 4)
    : [];
  const seen = new Set(recentItems.map((r) => r.toLowerCase()));
  const wordItems = words.filter((w) => !seen.has(w.toLowerCase())).slice(0, 6);

  const items: Item[] = [
    ...recentItems.map((text) => ({ kind: "recent" as const, text })),
    ...savedItems.map((track) => ({ kind: "saved" as const, track })),
    ...wordItems.map((text) => ({ kind: "word" as const, text })),
  ];

  useEffect(() => setActive(-1), [q]);

  function pick(item: Item) {
    setOpen(false);
    if (item.kind === "saved") onPlaySaved(item.track);
    else onSearch(item.text);
  }

  function removeRecent(text: string) {
    const next = readRecent().filter((x) => x !== text);
    writeRecent(next);
    setRecent(next);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "Enter" && active < 0) return setOpen(false); // the form does the search
    if (!items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter" && open && active >= 0) {
      e.preventDefault();
      pick(items[active]);
    }
  }

  const row = (i: number) =>
    cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[14px]", i === active ? "bg-subtle" : "hover:bg-subtle/70");
  let n = -1;

  return (
    <div ref={boxRef} className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.75} />
      <input
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={disabled ? "Search is off (no YouTube key)" : "Songs, albums, artists"}
        disabled={disabled}
        className="h-[34px] w-full rounded-[9px] bg-fill pl-9 pr-3 text-[14px] outline-none placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent widgets:rounded-full"
        autoComplete="off"
        spellCheck={false}
        maxLength={100}
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-autocomplete="list"
      />
      {open && !disabled && items.length > 0 && (
        <div role="listbox" className="pop absolute inset-x-0 top-full z-30 mt-1.5 max-h-[60vh] overflow-y-auto p-1.5">
          {recentItems.length > 0 && <p className="px-3 pb-1 pt-1.5 text-[12px] text-muted">Recent</p>}
          {recentItems.map((text) => {
            const i = ++n;
            return (
              <div key={`r-${text}`} className={cn(row(i), "group")} role="option" aria-selected={i === active}>
                <button type="button" onClick={() => pick({ kind: "recent", text })} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <Clock className="size-4 shrink-0 text-muted" strokeWidth={1.75} />
                  <span className="truncate">{text}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeRecent(text)}
                  className="grid size-6 shrink-0 place-items-center rounded-full text-muted opacity-0 hover:text-ink group-hover:opacity-100"
                  title="Remove from recent"
                >
                  <X className="size-3.5" strokeWidth={1.75} />
                </button>
              </div>
            );
          })}

          {savedItems.length > 0 && <p className="px-3 pb-1 pt-2 text-[12px] text-muted">Your songs</p>}
          {savedItems.map((track) => {
            const i = ++n;
            return (
              <button key={`s-${track.videoId}`} type="button" onClick={() => pick({ kind: "saved", track })} className={row(i)} role="option" aria-selected={i === active}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumbOf(track.videoId)} alt="" className="h-7 w-11 shrink-0 rounded object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{track.title}</span>
                  <span className="block truncate text-[12px] text-muted">{track.channel}</span>
                </span>
                <Play className="size-3.5 shrink-0 text-muted" fill="currentColor" strokeWidth={1.75} />
              </button>
            );
          })}

          {wordItems.length > 0 && <p className="px-3 pb-1 pt-2 text-[12px] text-muted">Suggestions</p>}
          {wordItems.map((text) => {
            const i = ++n;
            return (
              <button key={`w-${text}`} type="button" onClick={() => pick({ kind: "word", text })} className={row(i)} role="option" aria-selected={i === active}>
                <Search className="size-4 shrink-0 text-muted" strokeWidth={1.75} />
                <span className="truncate">{text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
