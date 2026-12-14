"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gamepad2, Play, Plus, Trash2 } from "lucide-react";
import { deleteGame } from "@/app/actions/games";
import { Modal } from "@/components/Modal";
import { EmptyState, Progress } from "@/components/ui";
import { CHUNK_BYTES, formatBytes } from "@/lib/games";

type GameRow = { id: number; title: string; sizeBytes: number; addedAt: string };

async function post(step: string, body: BodyInit, query = "") {
  const r = await fetch(`/api/games/upload?step=${step}${query}`, { method: "POST", body });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? "The upload failed.");
  return data;
}

// Your games: add (uploaded in pieces under the server's request limit), play, delete.
export function GamesManager({ games }: { games: GameRow[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const cancelled = useRef(false);
  const [upload, setUpload] = useState<{ name: string; pct: number; id?: string } | null>(null);
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [toDelete, setToDelete] = useState<GameRow | null>(null);
  const [pending, start] = useTransition();

  async function add(file: File) {
    cancelled.current = false;
    setMsg(null);
    setUpload({ name: file.name, pct: 0 });
    let id: string | undefined;
    try {
      ({ id } = await post("start", JSON.stringify({ name: file.name, size: file.size })));
      setUpload({ name: file.name, pct: 0, id });
      for (let offset = 0; offset < file.size; offset += CHUNK_BYTES) {
        if (cancelled.current) throw new Error("Upload cancelled.");
        const piece = file.slice(offset, offset + CHUNK_BYTES);
        // one retry per piece: a dropped connection shouldn't lose a 1 GB upload
        await post("chunk", piece, `&id=${id}&offset=${offset}`).catch(() => post("chunk", piece, `&id=${id}&offset=${offset}`));
        setUpload({ name: file.name, pct: Math.round(((offset + piece.size) / file.size) * 100), id });
      }
      const { game } = await post("finish", JSON.stringify({ id }));
      setMsg({ text: `Added ${game.title}.` });
      router.refresh();
    } catch (e) {
      if (id) await post("cancel", JSON.stringify({ id })).catch(() => {});
      setMsg({ text: e instanceof Error ? e.message : "The upload failed.", bad: true });
    } finally {
      setUpload(null);
      if (input.current) input.current.value = "";
    }
  }

  function remove(g: GameRow) {
    start(async () => {
      const r = await deleteGame(g.id);
      setToDelete(null);
      setMsg(r?.error ? { text: r.error, bad: true } : { text: `Deleted ${g.title}.` });
      router.refresh();
    });
  }

  return (
    <section className="card overflow-hidden" aria-labelledby="games-h">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id="games-h" className="title-section">Your games</h2>
        <input
          ref={input}
          type="file"
          accept=".iso,.cso"
          className="sr-only"
          id="game-file"
          onChange={(e) => e.target.files?.[0] && add(e.target.files[0])}
          disabled={!!upload}
        />
        <label htmlFor="game-file" className={`btn-primary h-10 cursor-pointer ${upload ? "pointer-events-none opacity-60" : ""}`}>
          <Plus className="size-4" strokeWidth={2} /> Add game
        </label>
      </div>

      {upload && (
        <div className="border-b border-line px-5 py-4" role="status" aria-live="polite">
          <div className="mb-2 flex items-center justify-between gap-3 text-[14px]">
            <span className="min-w-0 truncate">Uploading {upload.name}… {upload.pct}%</span>
            <button type="button" className="btn-ghost h-8 px-3" onClick={() => (cancelled.current = true)}>
              Cancel
            </button>
          </div>
          <Progress value={upload.pct} />
          <p className="mt-2 text-[13px] text-muted">Keep this page open until it finishes.</p>
        </div>
      )}

      {msg && (
        <p role="status" className={`border-b border-line px-5 py-3 text-[14px] ${msg.bad ? "text-red-600 dark:text-red-400" : "text-muted"}`}>
          {msg.text}
        </p>
      )}

      {games.length === 0 ? (
        <EmptyState icon={Gamepad2} title="No games yet" text="Add a PSP game you own (.iso or .cso). It's stored on the Hub, never shared." />
      ) : (
        <ul className="divide-y divide-line">
          {games.map((g) => (
            <li key={g.id} className="flex items-center gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{g.title}</p>
                <p className="text-[13px] text-muted">
                  {formatBytes(g.sizeBytes)} · added {g.addedAt}
                </p>
              </div>
              {/* a full page load, not client navigation: the play page needs its own security headers */}
              <a href={`/games/play/${g.id}`} className="btn-primary h-10">
                <Play className="size-4" strokeWidth={2} /> Play
              </a>
              <button type="button" className="btn-ghost h-10 px-3" aria-label={`Delete ${g.title}`} onClick={() => setToDelete(g)}>
                <Trash2 className="size-4" strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title="Delete game?">
        <p className="text-[15px]">
          Delete <strong>{toDelete?.title}</strong> and its save from the Hub? This can&apos;t be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={() => setToDelete(null)}>
            Keep it
          </button>
          <button type="button" className="btn-primary" disabled={pending} onClick={() => toDelete && remove(toDelete)}>
            Delete
          </button>
        </div>
      </Modal>
    </section>
  );
}
