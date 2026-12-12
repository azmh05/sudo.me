"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ExternalLink,
  Heart,
  ListMusic,
  Loader2,
  MicVocal,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Search,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { addToPlaylist, getLyrics, listOwnPlaylists } from "@/app/actions/music";
import type { Lyrics } from "@/lib/music";
import { formatDuration, tidySong } from "@/lib/music-types";
import { cn } from "@/lib/utils";
import { useMusic } from "./MusicProvider";

// The big "now playing" pop-up: opened by clicking the song name in the player bar.
// The ··· menu hides "View lyrics" and "Open in YouTube".
export function NowPlayingPopup() {
  const m = useMusic();
  const cur = m.current!;
  const { song, artist } = tidySong(cur.title, cur.channel);
  const [view, setView] = useState<"cover" | "lyrics">("cover");
  const [menu, setMenu] = useState<"none" | "more" | "add">("none");
  const fav = cur.videoId ? m.favIds.has(cur.videoId) : false;

  // Close with Esc.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menu !== "none") setMenu("none");
      else m.setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu, m]);

  const iconBtn = "grid size-10 place-items-center rounded-full text-ink transition-colors hover:bg-subtle disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <div
      className="no-print fixed inset-0 z-50 grid place-items-center bg-black/40 p-3 backdrop-blur-[3px]"
      onMouseDown={(e) => e.target === e.currentTarget && m.setExpanded(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Now playing"
    >
      <div className="relative flex max-h-[calc(100dvh-24px)] w-full max-w-[400px] flex-col rounded-[28px] border border-line bg-surface px-6 pb-6 pt-4 text-ink shadow-2xl sm:px-7">
        {/* Top row */}
        <div className="flex items-center justify-between">
          {view === "lyrics" ? (
            <button type="button" onClick={() => setView("cover")} className={iconBtn} title="Back to cover">
              <ArrowLeft className="size-5" strokeWidth={1.75} />
            </button>
          ) : (
            <button type="button" onClick={() => m.setExpanded(false)} className={iconBtn} title="Close">
              <ChevronDown className="size-5" strokeWidth={1.75} />
            </button>
          )}
          <div className="min-w-0 px-2 text-center leading-tight">
            {view === "lyrics" ? (
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">Lyrics</p>
            ) : (
              <>
                <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-muted">Playing from</p>
                <p className="truncate text-[13px] font-semibold">
                  {m.source ?? "Music"}
                  {m.position.total > 1 && <span className="font-normal text-muted"> · {m.position.index} of {m.position.total}</span>}
                </p>
              </>
            )}
          </div>
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenu(menu === "more" ? "none" : "more")}
              className={cn(iconBtn, menu === "more" && "bg-subtle")}
              title="More"
              aria-haspopup="menu"
              aria-expanded={menu === "more"}
            >
              <MoreHorizontal className="size-5" strokeWidth={1.75} />
            </button>
            {menu === "more" && (
              <div role="menu" className="card absolute right-0 top-full z-10 mt-1 w-52 p-1.5 shadow-xl">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setView(view === "lyrics" ? "cover" : "lyrics");
                    setMenu("none");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-[14px] hover:bg-subtle"
                >
                  <MicVocal className="size-4 text-muted" strokeWidth={1.75} />
                  {view === "lyrics" ? "Hide lyrics" : "View lyrics"}
                </button>
                {cur.videoId && (
                  <a
                    role="menuitem"
                    href={`https://www.youtube.com/watch?v=${cur.videoId}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMenu("none")}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[14px] hover:bg-subtle"
                  >
                    <ExternalLink className="size-4 text-muted" strokeWidth={1.75} />
                    Open in YouTube
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {view === "cover" ? (
          <>
            <Cover videoId={cur.videoId} />
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[20px] font-semibold leading-tight" title={cur.title}>
                  {song}
                </p>
                <p className="mt-1 truncate text-[14px] text-muted">{artist}</p>
              </div>
              {cur.videoId && (
                <button
                  type="button"
                  onClick={() => m.toggleFavourite({ videoId: cur.videoId, title: cur.title, channel: cur.channel, durationSec: m.duration ? Math.round(m.duration) : null })}
                  className={cn("grid size-10 shrink-0 place-items-center rounded-full transition-colors hover:bg-subtle", fav ? "text-[var(--spark)]" : "text-muted hover:text-ink")}
                  title={fav ? "Remove from Favourites" : "Add to Favourites"}
                >
                  <Heart className="size-6" strokeWidth={1.75} fill={fav ? "currentColor" : "none"} />
                </button>
              )}
            </div>
          </>
        ) : (
          <LyricsView videoId={cur.videoId} song={song} artist={artist} />
        )}

        {/* Time bar */}
        <div className="mt-5">
          <input
            type="range"
            min={0}
            max={Math.max(1, Math.floor(m.duration))}
            step={1}
            value={Math.min(Math.floor(m.time), Math.floor(m.duration) || 1)}
            onChange={(e) => m.seek(Number(e.target.value))}
            aria-label="Position in song"
            className="music-range music-range-ink w-full"
            style={{ "--pct": `${m.duration ? (m.time / m.duration) * 100 : 0}%` } as React.CSSProperties}
          />
          <div className="mt-1.5 flex justify-between text-[11.5px] tabular-nums text-muted">
            <span>{formatDuration(m.time)}</span>
            <span>{formatDuration(m.duration)}</span>
          </div>
        </div>

        {/* Controls */}
        <div className="mt-3 flex items-center justify-between">
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenu(menu === "add" ? "none" : "add")}
              disabled={!cur.videoId}
              className={iconBtn}
              title="Add to playlist"
            >
              <Plus className="size-5" strokeWidth={1.75} />
            </button>
            {menu === "add" && (
              <AddToPlaylistMenu
                track={{ videoId: cur.videoId, title: cur.title, channel: cur.channel, durationSec: m.duration ? Math.round(m.duration) : null }}
                onDone={() => setMenu("none")}
              />
            )}
          </div>
          <button type="button" onClick={m.prev} disabled={!m.hasPrev && m.time < 4} className={iconBtn} title="Previous">
            <SkipBack className="size-6" strokeWidth={1.75} fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={m.toggle}
            className="grid size-16 place-items-center rounded-full bg-accent text-accent-ink transition hover:opacity-90 active:scale-[0.98]"
            title={m.playing ? "Pause" : "Play"}
          >
            {m.loading && !m.playing ? (
              <Loader2 className="size-6 animate-spin" strokeWidth={2} />
            ) : m.playing ? (
              <Pause className="size-6" strokeWidth={2} fill="currentColor" />
            ) : (
              <Play className="size-6 translate-x-0.5" strokeWidth={2} fill="currentColor" />
            )}
          </button>
          <button type="button" onClick={m.next} disabled={!m.hasNext} className={iconBtn} title="Next">
            <SkipForward className="size-6" strokeWidth={1.75} fill="currentColor" />
          </button>
          <RepeatButton size="lg" />
        </div>
      </div>
    </div>
  );
}

const REPEAT_LABEL = { off: "Repeat off", all: "Repeat all (this list)", one: "Repeat one" } as const;

// Tap to change: Repeat off -> Repeat all -> Repeat one.
export function RepeatButton({ size = "sm", className }: { size?: "sm" | "lg"; className?: string }) {
  const m = useMusic();
  const Icon = m.repeat === "one" ? Repeat1 : Repeat;
  const on = m.repeat !== "off";
  return (
    <button
      type="button"
      onClick={m.cycleRepeat}
      title={`${REPEAT_LABEL[m.repeat]}. Tap to change.`}
      aria-label={REPEAT_LABEL[m.repeat]}
      className={cn(
        "relative grid place-items-center rounded-full transition-colors hover:bg-subtle",
        size === "lg" ? "size-10" : "size-9",
        on ? "text-[var(--spark)]" : "text-muted hover:text-ink",
        className,
      )}
    >
      <Icon className={size === "lg" ? "size-5" : "size-4"} strokeWidth={1.9} />
      {on && <span className="absolute bottom-0.5 size-1 rounded-full bg-[var(--spark)]" />}
    </button>
  );
}

// Big square picture. Tries the sharp version first, then the small one.
function Cover({ videoId }: { videoId: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => setSrc(videoId ? `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg` : ""), [videoId]);
  return (
    <div className="my-5 aspect-square w-full overflow-hidden rounded-[18px] bg-subtle shadow-[0_18px_40px_rgb(0_0_0/0.22)]">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="size-full object-cover"
          onLoad={(e) => {
            // YouTube sends a tiny grey picture when there's no sharp version.
            if (e.currentTarget.naturalWidth < 200 && src.includes("maxres")) setSrc(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
          }}
          onError={() => src.includes("maxres") && setSrc(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`)}
        />
      ) : (
        <div className="grid size-full place-items-center">
          <ListMusic className="size-12 text-muted" strokeWidth={1.5} />
        </div>
      )}
    </div>
  );
}

function LyricsView({ videoId, song, artist }: { videoId: string; song: string; artist: string }) {
  const m = useMusic();
  const [state, setState] = useState<{ key: string; lyrics: Lyrics | null; loading: boolean }>({ key: "", lyrics: null, loading: true });
  const key = `${videoId}|${song}`;
  const durRef = useRef(m.duration);
  durRef.current = m.duration;

  useEffect(() => {
    if (!song) return;
    let alive = true;
    setState({ key, lyrics: null, loading: true });
    const t = window.setTimeout(async () => {
      const lyrics = await getLyrics(song, artist, durRef.current || null).catch(() => null);
      if (alive) setState({ key, lyrics, loading: false });
    }, 300); // wait a moment so the song length is known
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [key, song, artist]);

  // Which timed line is being sung now.
  const synced = state.lyrics?.synced ?? null;
  let active = -1;
  if (synced) for (let i = 0; i < synced.length && synced[i].at <= m.time + 0.3; i++) active = i;

  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = boxRef.current;
    const el = box?.querySelector<HTMLElement>(`[data-line="${active}"]`);
    if (box && el) box.scrollTo({ top: el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2, behavior: "smooth" });
  }, [active]);

  return (
    <>
      <div className="my-4 flex items-center gap-3">
        {videoId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
        )}
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">{song}</p>
          <p className="truncate text-[13px] text-muted">{artist}</p>
        </div>
      </div>

      <div
        ref={boxRef}
        className="relative h-[min(46dvh,340px)] overflow-y-auto [mask-image:linear-gradient(to_bottom,transparent,#000_8%,#000_88%,transparent)]"
      >
        {state.loading || state.key !== key ? (
          <div className="grid h-full place-items-center text-muted">
            <Loader2 className="size-6 animate-spin" strokeWidth={1.75} />
          </div>
        ) : synced ? (
          <div className="py-[18%]">
            {synced.map((l, i) => (
              <button
                key={i}
                type="button"
                data-line={i}
                onClick={() => m.seek(l.at)}
                className={cn(
                  "block w-full py-1 text-left text-[19px] font-semibold leading-snug transition-colors",
                  i === active ? "text-ink" : i < active ? "text-muted/70" : "text-muted",
                )}
                title="Jump here"
              >
                {l.line || "♪"}
              </button>
            ))}
          </div>
        ) : state.lyrics?.plain ? (
          <p className="whitespace-pre-line py-4 text-[16px] font-medium leading-relaxed text-ink">{state.lyrics.plain}</p>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2.5 px-4 text-center">
            <div className="grid size-12 place-items-center rounded-2xl bg-subtle">
              <MicVocal className="size-5 text-ink" strokeWidth={1.75} />
            </div>
            <p className="text-[16px] font-semibold">No lyrics for this song</p>
            <p className="text-[13.5px] text-muted">Some songs don&apos;t have lyrics yet. The song keeps playing as normal.</p>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(`${artist} ${song} lyrics`)}`}
              target="_blank"
              rel="noreferrer"
              className="btn-ghost mt-1 h-10 border border-line px-3.5 text-[14px] text-ink"
            >
              <Search className="size-4" strokeWidth={1.75} /> Search lyrics on Google
            </a>
          </div>
        )}
      </div>
      {state.lyrics && !state.loading && <p className="mt-2 text-[11px] text-muted">Lyrics from LRCLIB</p>}
    </>
  );
}

function AddToPlaylistMenu({ track, onDone }: { track: { videoId: string; title: string; channel: string; durationSec: number | null }; onDone: () => void }) {
  const [lists, setLists] = useState<{ id: number; name: string }[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();

  useEffect(() => {
    listOwnPlaylists().then(setLists).catch(() => setLists([]));
  }, []);

  return (
    <div className="card absolute bottom-full left-0 z-10 mb-2 w-56 p-1.5 shadow-xl">
      <p className="px-3 pb-1 pt-1.5 text-[12px] text-muted">{msg ?? "Add to playlist"}</p>
      {lists === null ? (
        <div className="grid h-12 place-items-center text-muted">
          <Loader2 className="size-4 animate-spin" />
        </div>
      ) : lists.length === 0 ? (
        <p className="px-3 pb-2 text-[13px] text-muted">No playlists yet. Make one on the Music page.</p>
      ) : (
        lists.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={busy}
            onClick={() =>
              start(async () => {
                const r = await addToPlaylist(p.id, track);
                setMsg(r?.error ?? r?.message ?? null);
                window.setTimeout(onDone, 900);
              })
            }
            className="block w-full truncate rounded-lg px-3 py-2 text-left text-[14px] hover:bg-subtle"
          >
            {p.name}
          </button>
        ))
      )}
    </div>
  );
}
