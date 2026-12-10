"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { searchHub, type SearchHit } from "@/app/actions/search";
import { NAV, SUB_PAGES } from "@/lib/nav";
import { cn } from "@/lib/utils";

export const OPEN_SEARCH_EVENT = "sudo:open-search";

export function openSearch() {
  window.dispatchEvent(new Event(OPEN_SEARCH_EVENT));
}

type Row = SearchHit;

const PAGES: Row[] = [
  ...NAV.map((n) => ({ key: `p${n.href}`, group: "Pages", title: n.label, href: n.href })),
  ...SUB_PAGES.map((p) => ({ key: `s${p.href}`, group: "Pages", title: p.label, sub: p.parent, href: p.href })),
];

// Ctrl+K (or ⌘K) anywhere: jump to a page or find a bill, goal, task, record…
export function SearchPalette() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Row[]>([]);
  const [sel, setSel] = useState(0);
  const [loading, start] = useTransition();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      setQ("");
      setHits([]);
      setSel(0);
      requestAnimationFrame(() => input.current?.focus());
    }
    if (!open && d.open) d.close();
  }, [open]);

  // Ask the server for matching items, a moment after typing stops.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      start(async () => {
        const res = await searchHub(term);
        setHits(res);
      });
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const pages = term
      ? PAGES.filter((p) => `${p.title} ${p.sub ?? ""}`.toLowerCase().includes(term))
      : PAGES.filter((p) => p.key.startsWith("p"));
    return [...pages.slice(0, term ? 6 : 10), ...hits];
  }, [q, hits]);

  useEffect(() => setSel(0), [rows.length]);

  function go(r: Row | undefined) {
    if (!r) return;
    setOpen(false);
    router.push(r.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(rows.length - 1, s + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(0, s - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(rows[sel]);
    }
  }

  let lastGroup = "";

  return (
    <dialog
      ref={dialog}
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === dialog.current && setOpen(false)}
      className="mx-auto mt-[12vh] w-[calc(100%-1.5rem)] max-w-xl overflow-hidden rounded-[20px] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-[rgb(63_56_53/0.22)] backdrop:backdrop-blur-[2px]"
    >
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search className="size-[18px] shrink-0 text-muted" strokeWidth={1.75} />
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search pages, bills, goals, tasks, records…"
          autoComplete="off"
          spellCheck={false}
          className="h-14 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted/70"
        />
        <kbd className="hidden rounded-md border font-sans border-line px-1.5 py-0.5 text-[11px] text-muted sm:block">Esc</kbd>
      </div>

      <ul className="max-h-[52vh] overflow-y-auto p-2">
        {rows.map((r, i) => {
          const header = r.group !== lastGroup ? r.group : null;
          lastGroup = r.group;
          return (
            <li key={r.key}>
              {header && <p className="eyebrow px-3 pb-1.5 pt-3">{header}</p>}
              <button
                type="button"
                onMouseMove={() => setSel(i)}
                onClick={() => go(r)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left",
                  i === sel ? "bg-subtle" : "",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px]">{r.title}</span>
                  {r.sub && <span className="block truncate text-[12px] text-muted">{r.sub}</span>}
                </span>
                {i === sel && <CornerDownLeft className="size-4 shrink-0 text-muted" strokeWidth={1.75} />}
              </button>
            </li>
          );
        })}
        {q.trim().length >= 2 && !loading && rows.length === 0 && (
          <li className="px-3 py-8 text-center text-[14px] text-muted">Nothing found for “{q.trim()}”</li>
        )}
        {loading && hits.length === 0 && q.trim().length >= 2 && (
          <li className="px-3 py-3 text-[13px] text-muted">Searching…</li>
        )}
      </ul>
    </dialog>
  );
}
