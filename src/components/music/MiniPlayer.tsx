"use client";

import { Heart, ListMusic, Loader2, Pause, Play, SkipBack, SkipForward, Video, VideoOff, Volume2, X } from "lucide-react";
import { formatDuration, thumbOf, tidySong } from "@/lib/music-types";
import { cn } from "@/lib/utils";
import { useMusic } from "./MusicProvider";
import { RepeatButton } from "./NowPlayingPopup";

// The small player bar at the bottom. It only shows while a song is loaded,
// and keeps playing as you move between pages.
export function MiniPlayer() {
  const m = useMusic();
  const cur = m.current!;
  const fav = cur.videoId ? m.favIds.has(cur.videoId) : false;
  const { song, artist } = cur.videoId ? tidySong(cur.title, cur.channel) : { song: cur.title, artist: cur.channel };
  const iconBtn = "grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <>
      {/* Space at the end of the page so the bar never hides the last item. */}
      <div aria-hidden data-player-space className="h-24" />
      <div
        role="region"
        aria-label="Music player"
        className="no-print pop fixed bottom-[calc(80px+env(safe-area-inset-bottom))] left-1/2 z-30 w-[min(720px,calc(100%-24px))] -translate-x-1/2 px-3 py-2.5 sm:bottom-5 widgets:rounded-[20px] widgets:sm:bottom-[92px] widgets:lg:bottom-[104px]"
      >
        {m.notice && <p className="mb-1.5 px-1 text-[12.5px] text-negative">{m.notice}</p>}
        <div className="flex items-center gap-3">
          {cur.videoId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbOf(cur.videoId)} alt="" className="size-11 shrink-0 rounded-xl object-cover" />
          ) : (
            <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-subtle">
              <ListMusic className="size-5 text-muted" strokeWidth={1.75} />
            </div>
          )}
          <button
            type="button"
            onClick={() => m.setExpanded(true)}
            className="min-w-0 flex-1 text-left sm:max-w-[200px]"
            title={`${cur.title} (click for details)`}
          >
            <p className="truncate text-[14px] font-medium hover:underline">{song}</p>
            <p className="truncate text-[12.5px] text-muted">{artist}</p>
          </button>

          <div className="flex shrink-0 items-center gap-1">
            <RepeatButton className="hidden sm:grid" />
            <button type="button" onClick={m.prev} disabled={!m.hasPrev && m.time < 4} className={cn(iconBtn, "hidden sm:grid")} title="Previous">
              <SkipBack className="size-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={m.toggle}
              className="grid size-10 place-items-center rounded-full bg-accent text-accent-ink transition hover:opacity-90"
              title={m.playing ? "Pause" : "Play"}
            >
              {m.loading && !m.playing ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={2} />
              ) : m.playing ? (
                <Pause className="size-4" strokeWidth={2} fill="currentColor" />
              ) : (
                <Play className="size-4 translate-x-px" strokeWidth={2} fill="currentColor" />
              )}
            </button>
            <button type="button" onClick={m.next} disabled={!m.hasNext} className={iconBtn} title="Next">
              <SkipForward className="size-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="hidden min-w-0 flex-1 items-center gap-2 text-[12px] tabular-nums text-muted md:flex">
            <span className="w-9 text-right">{formatDuration(m.time)}</span>
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.floor(m.duration))}
              step={1}
              value={Math.min(Math.floor(m.time), Math.floor(m.duration) || 1)}
              onChange={(e) => m.seek(Number(e.target.value))}
              aria-label="Position in song"
              className="music-range min-w-0 flex-1"
              style={{ "--pct": `${m.duration ? (m.time / m.duration) * 100 : 0}%` } as React.CSSProperties}
            />
            <span className="w-9">{formatDuration(m.duration)}</span>
          </div>

          <div className="flex shrink-0 items-center">
            {cur.videoId && (
              <button
                type="button"
                onClick={() => m.toggleFavourite({ videoId: cur.videoId, title: cur.title, channel: cur.channel, durationSec: m.duration ? Math.round(m.duration) : null })}
                className={cn(iconBtn, fav && "text-[var(--spark)] hover:text-[var(--spark)]")}
                title={fav ? "Remove from Favourites" : "Add to Favourites"}
              >
                <Heart className="size-4" strokeWidth={1.75} fill={fav ? "currentColor" : "none"} />
              </button>
            )}
            <label className="group relative hidden lg:block" title="Volume">
              <span className={iconBtn}>
                <Volume2 className="size-4" strokeWidth={1.75} />
              </span>
              <span className="absolute bottom-full left-1/2 hidden -translate-x-1/2 pb-2 group-focus-within:block group-hover:block">
                <span className="card block px-3 py-2">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={m.volume}
                  onChange={(e) => m.setVolume(Number(e.target.value))}
                  aria-label="Volume"
                  className="music-range w-28"
                  style={{ "--pct": `${m.volume}%` } as React.CSSProperties}
                />
                </span>
              </span>
            </label>
            <button type="button" onClick={() => m.setShowVideo(!m.showVideo)} className={cn(iconBtn, "hidden sm:grid")} title={m.showVideo ? "Hide video" : "Show video"}>
              {m.showVideo ? <VideoOff className="size-4" strokeWidth={1.75} /> : <Video className="size-4" strokeWidth={1.75} />}
            </button>
            <button type="button" onClick={m.close} className={iconBtn} title="Stop and close">
              <X className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
