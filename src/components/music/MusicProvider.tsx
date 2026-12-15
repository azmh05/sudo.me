"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { moreLike, notePlay, setFavourite } from "@/app/actions/music";
import { lockState } from "@/lib/lock-state";
import type { Track } from "@/lib/music-types";
import { MiniPlayer } from "./MiniPlayer";
import { NowPlayingPopup } from "./NowPlayingPopup";

// The music player lives here, in the page frame, so a song keeps playing
// while you move between pages. It uses YouTube's own embedded player.

type YTPlayer = {
  loadVideoById(id: string): void;
  loadPlaylist(args: { list: string; listType: "playlist"; index?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  nextVideo(): void;
  previousVideo(): void;
  seekTo(sec: number, allowSeekAhead: boolean): void;
  setVolume(v: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getVideoData?(): { video_id?: string; title?: string; author?: string };
  setLoop?(loop: boolean): void;
  getPlaylistIndex?(): number;
  getPlaylist?(): string[] | null;
  destroy(): void;
};
type YTNamespace = {
  Player: new (
    el: HTMLIFrameElement,
    opts: { events: { onReady?: () => void; onStateChange?: (e: { data: number }) => void; onError?: (e: { data: number }) => void } },
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve, reject) => {
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      before?.();
      resolve(window.YT!);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      apiPromise = null;
      reject(new Error("load"));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

export type NowPlaying = { videoId: string; title: string; channel: string };
export type RepeatMode = "off" | "all" | "one";
const REPEAT_KEY = "music_repeat";

type MusicState = {
  current: NowPlaying | null;
  /** "tracks" = songs from your page; "list" = a linked YouTube playlist */
  mode: "tracks" | "list";
  listName: string | null;
  playing: boolean;
  loading: boolean;
  time: number;
  duration: number;
  volume: number;
  showVideo: boolean;
  notice: string | null;
  hasPrev: boolean;
  hasNext: boolean;
  repeat: RepeatMode;
  /** Where the music is playing from, e.g. "Favourites" or a playlist name. */
  source: string | null;
  /** Position in the list: 1-based number and total (0 when unknown). */
  position: { index: number; total: number };
  nextTrack: Track | null;
  /** The big song pop-up. */
  expanded: boolean;
  setExpanded(v: boolean): void;
  cycleRepeat(): void;
  favIds: Set<string>;
  results: Track[] | null;
  query: string;
  playTracks(tracks: Track[], start: number, source?: string): void;
  playList(listId: string, name: string): void;
  toggle(): void;
  next(): void;
  prev(): void;
  seek(sec: number): void;
  setVolume(v: number): void;
  setShowVideo(v: boolean): void;
  close(): void;
  toggleFavourite(track: Track): void;
  setResults(query: string, tracks: Track[] | null): void;
};

const Ctx = createContext<MusicState | null>(null);
export function useMusic() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useMusic must be inside MusicProvider");
  return ctx;
}

const ERRORS: Record<number, string> = {
  2: "That song link isn't valid.",
  5: "That song can't play in this player.",
  100: "That song was removed from YouTube.",
  101: "The owner of that song doesn't allow playing it outside YouTube.",
  150: "The owner of that song doesn't allow playing it outside YouTube.",
  153: "YouTube refused to play this song here.",
};

export function MusicProvider({ favouriteIds, children }: { favouriteIds: string[]; children: React.ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const readyRef = useRef<Promise<YTPlayer> | null>(null);

  const queueRef = useRef<Track[]>([]);
  const indexRef = useRef(0);
  const modeRef = useRef<"tracks" | "list">("tracks");
  const addingRef = useRef(false);

  const [current, setCurrent] = useState<NowPlaying | null>(null);
  const [mode, setMode] = useState<"tracks" | "list">("tracks");
  const [listName, setListName] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVol] = useState(80);
  const [showVideo, setShowVideo] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pos, setPos] = useState({ hasPrev: false, hasNext: false });
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const repeatRef = useRef<RepeatMode>("off");
  const [source, setSource] = useState<string | null>(null);
  const [position, setPosition] = useState({ index: 0, total: 0 });
  const [nextTrack, setNextTrack] = useState<Track | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [favIds, setFavIds] = useState(() => new Set(favouriteIds));
  const [results, setResultsState] = useState<Track[] | null>(null);
  const [query, setQuery] = useState("");
  const [, startTransition] = useTransition();

  // Keep hearts in step with the saved Favourites (after a save or refresh).
  const favKey = favouriteIds.join(",");
  useEffect(() => setFavIds(new Set(favKey ? favKey.split(",") : [])), [favKey]);

  // Remember the repeat choice between visits.
  useEffect(() => {
    const r = localStorage.getItem(REPEAT_KEY);
    if (r === "all" || r === "one") {
      repeatRef.current = r;
      setRepeat(r);
    }
  }, []);

  useEffect(() => {
    const v = Number(localStorage.getItem("music_volume"));
    if (Number.isFinite(v) && v >= 0 && v <= 100 && localStorage.getItem("music_volume") !== null) setVol(v);
  }, []);

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((n) => (n === msg ? null : n)), 5000);
  }, []);

  const updatePos = useCallback(() => {
    if (modeRef.current === "list") return setPos({ hasPrev: true, hasNext: true });
    const i = indexRef.current;
    const q = queueRef.current;
    const loop = repeatRef.current === "all" && q.length > 1;
    setPos({ hasPrev: i > 0 || loop, hasNext: i < q.length - 1 || loop });
    setPosition({ index: i + 1, total: q.length });
    setNextTrack(q[i + 1] ?? (loop ? q[0] : null) ?? null);
  }, []);

  const startTrack = useCallback(
    (p: YTPlayer, i: number) => {
      const t = queueRef.current[i];
      if (!t) return;
      indexRef.current = i;
      setCurrent({ videoId: t.videoId, title: t.title, channel: t.channel });
      setTime(0);
      setDuration(t.durationSec ?? 0);
      setLoading(true);
      updatePos();
      p.loadVideoById(t.videoId);
      if (lockState.locked) return; // signed out behind the lock screen: just keep playing
      void notePlay(t).catch(() => {});
      // Up next: on the last song of the list, add more songs like it (unless Repeat is on).
      const q = queueRef.current;
      if (i === q.length - 1 && repeatRef.current === "off" && !addingRef.current) {
        addingRef.current = true;
        void moreLike(t, q.map((x) => x.videoId))
          .then((more) => {
            if (more.length && queueRef.current === q) {
              queueRef.current = [...q, ...more];
              updatePos();
            }
          })
          .catch(() => {})
          .finally(() => (addingRef.current = false));
      }
    },
    [updatePos],
  );

  const goNext = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (modeRef.current === "list") return p.nextVideo();
    if (indexRef.current < queueRef.current.length - 1) startTrack(p, indexRef.current + 1);
    else if (repeatRef.current === "all" && queueRef.current.length) startTrack(p, 0); // Repeat all: back to the first song of the same list
    else setPlaying(false);
  }, [startTrack]);

  // Creates the hidden YouTube player the first time something plays.
  const getPlayer = useCallback(
    (firstSrc: string): Promise<YTPlayer> => {
      if (readyRef.current) return readyRef.current;
      const p = loadYouTubeApi().then(
        (YT) =>
          new Promise<YTPlayer>((resolve) => {
            const iframe = document.createElement("iframe");
            const origin = encodeURIComponent(window.location.origin);
            iframe.src = `https://www.youtube.com/embed/${firstSrc}${firstSrc.includes("?") ? "&" : "?"}enablejsapi=1&playsinline=1&rel=0&origin=${origin}`;
            // The Hub sends no "referrer" to other sites, but YouTube's player needs one to start.
            iframe.referrerPolicy = "strict-origin-when-cross-origin";
            iframe.allow = "autoplay; encrypted-media; picture-in-picture";
            iframe.title = "Music player";
            iframe.className = "size-full";
            hostRef.current!.appendChild(iframe);
            const player = new YT.Player(iframe, {
              events: {
                onReady: () => {
                  player.setVolume(Number(localStorage.getItem("music_volume") ?? 80));
                  playerRef.current = player;
                  resolve(player);
                },
                onStateChange: (e) => {
                  if (e.data === 1) {
                    setPlaying(true);
                    setLoading(false);
                  } else if (e.data === 2) setPlaying(false);
                  else if (e.data === 3) setLoading(true);
                  else if (e.data === 0) {
                    if (repeatRef.current === "one") {
                      // Repeat one: play the same song again.
                      player.seekTo(0, true);
                      player.playVideo();
                    } else {
                      setPlaying(false);
                      if (modeRef.current === "tracks") goNext();
                    }
                  }
                  if (modeRef.current === "list") {
                    const d = player.getVideoData?.();
                    if (d?.video_id) setCurrent({ videoId: d.video_id, title: d.title || "YouTube song", channel: d.author ?? "" });
                    const list = player.getPlaylist?.();
                    const idx = player.getPlaylistIndex?.() ?? -1;
                    if (list?.length && idx >= 0) setPosition({ index: idx + 1, total: list.length });
                  }
                  const len = player.getDuration();
                  if (len > 0) setDuration(len);
                },
                onError: (e) => {
                  setLoading(false);
                  flash(ERRORS[e.data] ?? "That song can't be played.");
                  if (modeRef.current === "tracks" && indexRef.current < queueRef.current.length - 1) goNext();
                  else setPlaying(false);
                },
              },
            });
          }),
      );
      p.catch(() => {
        readyRef.current = null;
        setLoading(false);
        flash("Couldn't reach YouTube. Check your internet connection.");
      });
      readyRef.current = p;
      return p;
    },
    [flash, goNext],
  );

  // Update the time while playing.
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      setTime(p.getCurrentTime());
      const len = p.getDuration();
      if (len > 0) setDuration(len);
    }, 500);
    return () => window.clearInterval(id);
  }, [playing]);

  const playTracks = useCallback(
    (tracks: Track[], start: number, from?: string) => {
      if (!tracks[start]) return;
      queueRef.current = tracks;
      modeRef.current = "tracks";
      setMode("tracks");
      setListName(null);
      setSource(from ?? null);
      setLoading(true);
      setCurrent({ videoId: tracks[start].videoId, title: tracks[start].title, channel: tracks[start].channel });
      void getPlayer(tracks[start].videoId).then((p) => startTrack(p, start));
    },
    [getPlayer, startTrack],
  );

  const playList = useCallback(
    (listId: string, name: string) => {
      queueRef.current = [];
      modeRef.current = "list";
      setMode("list");
      setListName(name);
      setSource(name);
      setPosition({ index: 0, total: 0 });
      setNextTrack(null);
      setLoading(true);
      setCurrent({ videoId: "", title: name, channel: "Loading playlist…" });
      setPos({ hasPrev: true, hasNext: true });
      void getPlayer(`videoseries?list=${encodeURIComponent(listId)}`).then((p) => {
        p.loadPlaylist({ list: listId, listType: "playlist", index: 0 });
        p.setLoop?.(repeatRef.current === "all");
      });
    },
    [getPlayer],
  );

  const toggle = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (playing) p.pauseVideo();
    else p.playVideo();
  }, [playing]);

  const prev = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (p.getCurrentTime() > 4) return p.seekTo(0, true); // first tap: back to the start of the song
    if (modeRef.current === "list") return p.previousVideo();
    if (indexRef.current > 0) startTrack(p, indexRef.current - 1);
  }, [startTrack]);

  const seek = useCallback((sec: number) => {
    playerRef.current?.seekTo(sec, true);
    setTime(sec);
  }, []);

  const setVolume = useCallback((v: number) => {
    setVol(v);
    localStorage.setItem("music_volume", String(v));
    playerRef.current?.setVolume(v);
  }, []);

  const close = useCallback(() => {
    playerRef.current?.stopVideo();
    setPlaying(false);
    setCurrent(null);
    setShowVideo(false);
    setExpanded(false);
  }, []);

  // Repeat off -> Repeat all -> Repeat one -> off
  const cycleRepeat = useCallback(() => {
    const next: RepeatMode = repeatRef.current === "off" ? "all" : repeatRef.current === "all" ? "one" : "off";
    repeatRef.current = next;
    setRepeat(next);
    localStorage.setItem(REPEAT_KEY, next);
    playerRef.current?.setLoop?.(next === "all");
    updatePos();
  }, [updatePos]);

  const toggleFavourite = useCallback(
    (track: Track) => {
      const on = !favIds.has(track.videoId);
      setFavIds((s) => {
        const n = new Set(s);
        if (on) n.add(track.videoId);
        else n.delete(track.videoId);
        return n;
      });
      startTransition(async () => {
        const r = await setFavourite(track, on);
        if (r?.error) flash(r.error);
      });
    },
    [favIds, flash],
  );

  const setResults = useCallback((q: string, tracks: Track[] | null) => {
    setQuery(q);
    setResultsState(tracks);
  }, []);

  const value: MusicState = {
    current,
    mode,
    listName,
    playing,
    loading,
    time,
    duration,
    volume,
    showVideo,
    notice,
    hasPrev: pos.hasPrev,
    hasNext: pos.hasNext,
    repeat,
    source,
    position,
    nextTrack,
    expanded,
    setExpanded,
    cycleRepeat,
    favIds,
    results,
    query,
    playTracks,
    playList,
    toggle,
    next: goNext,
    prev,
    seek,
    setVolume,
    setShowVideo,
    close,
    toggleFavourite,
    setResults,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {/* The YouTube player itself. Hidden unless you tap "Video". */}
      <div
        ref={hostRef}
        aria-hidden={!showVideo}
        className={
          showVideo && current
            ? "no-print fixed bottom-[calc(156px+env(safe-area-inset-bottom))] right-3 z-30 aspect-video w-[min(360px,calc(100%-24px))] overflow-hidden rounded-2xl border border-line bg-black shadow-[var(--shadow)] lg:bottom-28 lg:right-6"
            : "pointer-events-none fixed bottom-0 right-0 -z-10 aspect-video w-[240px] opacity-0"
        }
      />
      {current && <MiniPlayer />}
      {current && expanded && <NowPlayingPopup />}
    </Ctx.Provider>
  );
}
