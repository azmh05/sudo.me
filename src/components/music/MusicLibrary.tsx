"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, ChevronRight, Heart, Link2, ListMusic, ListPlus, Loader2, Play, Plus, Search, Shuffle, X } from "lucide-react";
import { addToPlaylist, createPlaylist, deletePlaylist, getMusicHome, openAlbum, openArtist, removeFromPlaylist, searchMusic, type MusicHome } from "@/app/actions/music";
import { ConfirmDelete, FormError, Modal } from "@/components/Modal";
import { SubmitButton } from "@/components/SubmitButton";
import { EmptyState } from "@/components/ui";
import { formatDuration, thumbOf, tidySong, type Album, type PlaylistView, type Track } from "@/lib/music-types";
import { cn } from "@/lib/utils";
import { useMusic } from "./MusicProvider";
import { rememberSearch, SearchSuggest } from "./SearchSuggest";

type Tab = "home" | "results" | "favourites" | "playlists";
type View = { kind: "tabs" } | { kind: "artist"; name: string } | { kind: "album"; album: Album };

// Kept while you move between pages, so going back to Music shows the same things.
let lastAlbums: Album[] = [];
let homeCache: MusicHome | null = null;

const MOODS = [
  { label: "Chill", q: "chill songs" },
  { label: "Focus", q: "lofi focus music" },
  { label: "Workout", q: "workout songs" },
  { label: "Malay", q: "lagu melayu terbaru" },
  { label: "Indie", q: "indie pop songs" },
  { label: "Sleep", q: "sleep music calm" },
];

const shuffled = <T,>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const squareThumb = (url: string | null) => url?.replace(/\/(hq|sd|maxres)default\.jpg/, "/mqdefault.jpg") ?? null;

export function MusicLibrary({ favourites, playlists, canSearch }: { favourites: Track[]; playlists: PlaylistView[]; canSearch: boolean }) {
  const m = useMusic();
  const [tab, setTab] = useState<Tab>(m.results ? "results" : "home");
  const [view, setView] = useState<View>({ kind: "tabs" });
  const [albums, setAlbums] = useState<Album[]>(lastAlbums);
  const [q, setQ] = useState(m.query);
  const [error, setError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [openList, setOpenList] = useState<number | null>(null);
  const ownLists = playlists.filter((p) => !p.ytListId);

  function runSearch(raw: string) {
    const text = raw.trim();
    if (!text) return;
    setQ(text);
    setError(null);
    rememberSearch(text);
    startSearch(async () => {
      const r = await searchMusic(text);
      if (r.error) return setError(r.error);
      lastAlbums = r.albums ?? [];
      setAlbums(lastAlbums);
      m.setResults(text, r.tracks ?? []);
      setTab("results");
      setView({ kind: "tabs" });
    });
  }

  // Every saved song once (Favourites and your own playlists), for suggestions.
  const saved = [...favourites, ...ownLists.flatMap((p) => p.tracks)].filter(
    (t, i, all) => all.findIndex((x) => x.videoId === t.videoId) === i,
  );

  const tabs: { id: Tab; label: string }[] = [
    { id: "home", label: "Home" },
    ...(m.results ? [{ id: "results" as Tab, label: "Search results" }] : []),
    { id: "favourites", label: "Favourites" },
    { id: "playlists", label: "Playlists" },
  ];

  const list = playlists.find((p) => p.id === openList) ?? null;
  const openArtist = (name: string) => setView({ kind: "artist", name });
  const openAlbum = (album: Album) => setView({ kind: "album", album });

  return (
    <div className="space-y-7">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(q);
        }}
        autoComplete="off"
        className="flex max-w-[640px] gap-2.5"
      >
        <SearchSuggest
          value={q}
          onChange={setQ}
          onSearch={runSearch}
          onPlaySaved={(t) => m.playTracks([t], 0, "Your songs")}
          saved={saved}
          disabled={!canSearch}
        />
        <button type="submit" className="btn-primary" disabled={!canSearch || searching || !q.trim()}>
          {searching ? <Loader2 className="size-4 animate-spin" /> : "Search"}
        </button>
      </form>
      {error && <p className="-mt-4 text-[13.5px] text-negative">{error}</p>}
      {!canSearch && (
        <p className="-mt-4 text-[13.5px] text-muted">
          To search songs, add a free YouTube API key to your <code>.env</code> file (see README.md, &quot;Music: YouTube API key&quot;). Linked playlists still work without it.
        </p>
      )}

      <nav className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex gap-[26px] border-b border-line">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setOpenList(null);
                setView({ kind: "tabs" });
              }}
              className={cn(
                "-mb-px whitespace-nowrap border-b-[1.5px] pb-[11px] text-[13.5px] transition-colors",
                tab === t.id && view.kind === "tabs" ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      {view.kind === "artist" && <ArtistView key={view.name} name={view.name} ownLists={ownLists} onBack={() => setView({ kind: "tabs" })} onAlbum={openAlbum} />}
      {view.kind === "album" && <AlbumView key={view.album.listId} album={view.album} ownLists={ownLists} onBack={() => setView({ kind: "tabs" })} onArtist={openArtist} />}

      {view.kind === "tabs" && tab === "home" && (
        <Home canSearch={canSearch} onMood={runSearch} onAlbum={openAlbum} onArtist={openArtist} searching={searching} />
      )}

      {view.kind === "tabs" && tab === "results" && m.results && (
        <Results query={m.query} tracks={m.results} albums={albums} ownLists={ownLists} onArtist={openArtist} onAlbum={openAlbum} />
      )}

      {view.kind === "tabs" && tab === "favourites" && (
        <TrackList
          tracks={favourites}
          source="Favourites"
          ownLists={ownLists}
          header={favourites.length > 1 ? <PlayAll onPlay={() => m.playTracks(favourites, 0, "Favourites")} count={favourites.length} /> : null}
          empty={<EmptyState icon={Heart} title="No favourites yet" text="Search a song and tap the heart to keep it here." />}
        />
      )}

      {view.kind === "tabs" &&
        tab === "playlists" &&
        (list ? (
          <PlaylistDetail list={list} ownLists={ownLists} onBack={() => setOpenList(null)} />
        ) : (
          <Playlists playlists={playlists} onOpen={setOpenList} />
        ))}
    </div>
  );
}

function Shelf({ title, action, children }: { title: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="anim-up">
      <div className="mb-3.5 flex items-baseline justify-between gap-4">
        <h2 className="text-[16px] font-medium tracking-[-0.01em]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Home({
  canSearch,
  onMood,
  onAlbum,
  onArtist,
  searching,
}: {
  canSearch: boolean;
  onMood: (q: string) => void;
  onAlbum: (a: Album) => void;
  onArtist: (name: string) => void;
  searching: boolean;
}) {
  const m = useMusic();
  const [home, setHome] = useState<MusicHome | null>(homeCache);
  useEffect(() => {
    let live = true;
    getMusicHome(canSearch)
      .then((h) => {
        homeCache = h;
        if (live) setHome(h);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [canSearch]);

  const picks = home?.quickPicks ?? [];
  const because = home?.because ?? null;

  return (
    <div className="space-y-10">
      {canSearch && (
        <div className="flex flex-wrap gap-2">
          {MOODS.map((c) => (
            <button
              key={c.label}
              type="button"
              disabled={searching}
              onClick={() => onMood(c.q)}
              className="h-8 rounded-full bg-subtle px-3.5 text-[13px] text-muted transition-colors hover:bg-sand hover:text-ink disabled:opacity-50"
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      <Shelf
        title="Quick picks"
        action={
          picks.length > 1 && (
            <button type="button" onClick={() => m.playTracks(picks, 0, "Quick picks")} className="text-[13px] text-muted hover:text-ink">
              Play all
            </button>
          )
        }
      >
        {home === null ? (
          <p className="text-[13.5px] text-muted">Loading…</p>
        ) : picks.length === 0 ? (
          <p className="text-[13.5px] text-muted">Play a few songs and the ones you play most will show up here.</p>
        ) : (
          <div className="grid gap-x-8 gap-y-1 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {picks.map((t, i) => (
              <PickRow key={t.videoId} track={t} onPlay={() => m.playTracks(picks, i, "Quick picks")} />
            ))}
          </div>
        )}
      </Shelf>

      {because && because.tracks.length > 0 && (
        <Shelf
          title={
            <>
              <span className="mb-0.5 block text-[12px] font-normal text-muted">Because you played {tidySong(because.seed.title, because.seed.channel).song}</span>
              More from{" "}
              <button type="button" onClick={() => onArtist(because.artist)} className="hover:underline">
                {because.artist}
              </button>
            </>
          }
        >
          <CardRow>
            {because.tracks.map((t, i) => (
              <SongCard key={t.videoId} track={t} onPlay={() => m.playTracks(because.tracks, i, `More from ${because.artist}`)} />
            ))}
          </CardRow>
        </Shelf>
      )}

      {because && because.albums.length > 0 && (
        <Shelf title="Albums for you">
          <CardRow>
            {because.albums.map((a) => (
              <AlbumCard key={a.listId} album={a} onOpen={() => onAlbum(a)} />
            ))}
          </CardRow>
        </Shelf>
      )}
    </div>
  );
}

function CardRow({ children }: { children: React.ReactNode }) {
  return <div className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 [&>*]:w-[168px] [&>*]:shrink-0 [&>*]:snap-start">{children}</div>;
}

function Cover({ src, className, children }: { src: string | null; className?: string; children?: React.ReactNode }) {
  return (
    <span className={cn("relative block overflow-hidden rounded-lg bg-subtle", className)}>
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      )}
      {children}
    </span>
  );
}

function PickRow({ track, onPlay }: { track: Track; onPlay: () => void }) {
  const m = useMusic();
  const now = m.current?.videoId === track.videoId;
  const { song, artist } = tidySong(track.title, track.channel);
  return (
    <button type="button" onClick={onPlay} className="group flex min-w-0 items-center gap-3 rounded-lg py-1.5 text-left">
      <Cover src={thumbOf(track.videoId)} className="size-12 shrink-0">
        <span className={cn("absolute inset-0 grid place-items-center bg-black/35 text-white transition-opacity", now ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
          <Play className="size-4" fill="currentColor" />
        </span>
      </Cover>
      <span className="min-w-0">
        <span className={cn("block truncate text-[14px]", now && "text-accent")}>{song}</span>
        <span className="block truncate text-[12.5px] text-muted">{artist}</span>
      </span>
    </button>
  );
}

function SongCard({ track, onPlay }: { track: Track; onPlay: () => void }) {
  const { song, artist } = tidySong(track.title, track.channel);
  return (
    <button type="button" onClick={onPlay} className="group text-left">
      <Cover src={thumbOf(track.videoId)} className="aspect-square w-full">
        <span className="absolute bottom-2 right-2 grid size-9 translate-y-1 place-items-center rounded-full bg-ink text-bg opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
          <Play className="size-4 translate-x-px" fill="currentColor" />
        </span>
      </Cover>
      <span className="mt-2 block truncate text-[13.5px]">{song}</span>
      <span className="block truncate text-[12.5px] text-muted">{artist}</span>
    </button>
  );
}

function AlbumCard({ album, onOpen, showArtist = true }: { album: Album; onOpen: () => void; showArtist?: boolean }) {
  return (
    <button type="button" onClick={onOpen} className="group text-left">
      <Cover src={squareThumb(album.thumb)} className="aspect-square w-full transition group-hover:opacity-90" />
      <span className="mt-2 block truncate text-[13.5px]">{album.title}</span>
      <span className="block truncate text-[12.5px] text-muted">
        {["Album", showArtist ? album.artist : null, album.year].filter(Boolean).join(" · ")}
      </span>
    </button>
  );
}

// The artist most of the results are by, for the "Top result" card.
function topArtist(query: string, tracks: Track[], albums: Album[]) {
  const names = [...albums.map((a) => a.artist), ...tracks.map((t) => tidySong(t.title, t.channel).artist)].filter(Boolean);
  const count = new Map<string, number>();
  for (const n of names) count.set(n, (count.get(n) ?? 0) + 1);
  const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  const q = query.trim().toLowerCase();
  return names.find((n) => n.toLowerCase() === q) ?? best ?? null;
}

function Results({
  query,
  tracks,
  albums,
  ownLists,
  onArtist,
  onAlbum,
}: {
  query: string;
  tracks: Track[];
  albums: Album[];
  ownLists: PlaylistView[];
  onArtist: (name: string) => void;
  onAlbum: (a: Album) => void;
}) {
  const m = useMusic();
  const artist = topArtist(query, tracks, albums);
  if (!tracks.length && !albums.length) return <EmptyState icon={Search} title="No songs found" text="Try other words, like the artist and song name." />;
  return (
    <div className="space-y-10">
      {artist && (
        <Shelf title="Top result">
          <button type="button" onClick={() => onArtist(artist)} className="group flex w-full max-w-[460px] items-center gap-4 rounded-xl border border-line p-4 text-left transition-colors hover:bg-subtle">
            <Cover src={albums[0] ? squareThumb(albums[0].thumb) : tracks[0] ? thumbOf(tracks[0].videoId) : null} className="size-16 shrink-0 rounded-full" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[18px] font-medium tracking-[-0.01em]">{artist}</span>
              <span className="block text-[12.5px] text-muted">Artist · songs and albums</span>
            </span>
            <ChevronRight className="size-4 text-faint group-hover:text-ink" />
          </button>
        </Shelf>
      )}
      {tracks.length > 0 && (
        <Shelf
          title="Songs"
          action={
            <button type="button" onClick={() => m.playTracks(tracks, 0, "Search results")} className="text-[13px] text-muted hover:text-ink">
              Play all
            </button>
          }
        >
          <TrackList tracks={tracks} source="Search results" ownLists={ownLists} empty={null} />
        </Shelf>
      )}
      {albums.length > 0 && (
        <Shelf title="Albums">
          <CardRow>
            {albums.map((a) => (
              <AlbumCard key={a.listId} album={a} onOpen={() => onAlbum(a)} />
            ))}
          </CardRow>
        </Shelf>
      )}
    </div>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
      <ArrowLeft className="size-4" strokeWidth={1.75} /> Back
    </button>
  );
}

function PlayButtons({ tracks, source }: { tracks: Track[]; source: string }) {
  const m = useMusic();
  return (
    <div className="flex items-center gap-2.5">
      <button type="button" disabled={!tracks.length} onClick={() => m.playTracks(tracks, 0, source)} className="grid size-12 place-items-center rounded-full bg-ink text-bg transition hover:opacity-90 disabled:opacity-40" title="Play">
        <Play className="size-5 translate-x-px" fill="currentColor" />
      </button>
      <button type="button" disabled={!tracks.length} onClick={() => m.playTracks(shuffled(tracks), 0, source)} className="btn-outline">
        <Shuffle className="size-4" strokeWidth={1.75} /> Shuffle
      </button>
    </div>
  );
}

function ArtistView({ name, ownLists, onBack, onAlbum }: { name: string; ownLists: PlaylistView[]; onBack: () => void; onAlbum: (a: Album) => void }) {
  const [data, setData] = useState<{ tracks?: Track[]; albums?: Album[]; error?: string } | null>(null);
  useEffect(() => {
    void openArtist(name).then(setData);
  }, [name]);
  const tracks = data?.tracks ?? [];
  const albums = data?.albums ?? [];
  return (
    <div className="space-y-9">
      <div className="anim-up -mx-4 rounded-none bg-gradient-to-b from-accent/15 to-transparent px-4 pb-6 pt-5 sm:mx-0 sm:rounded-2xl sm:px-8 sm:pt-7">
        <BackButton onBack={onBack} />
        <p className="mt-6 text-[12px] uppercase tracking-[0.08em] text-muted">Artist</p>
        <h2 className="mt-1 text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">{name}</h2>
        <p className="mt-2 text-[13.5px] text-muted">{data ? `${tracks.length} songs · ${albums.length} albums & singles` : "Loading…"}</p>
        <div className="mt-5">
          <PlayButtons tracks={tracks} source={name} />
        </div>
      </div>
      {data?.error && <p className="text-[13.5px] text-negative">{data.error}</p>}
      {tracks.length > 0 && (
        <Shelf title="Top songs">
          <TrackList tracks={tracks} source={name} ownLists={ownLists} empty={null} numbered />
        </Shelf>
      )}
      {albums.length > 0 && (
        <Shelf title="Albums">
          <div className="grid grid-cols-2 gap-5 @2xl:grid-cols-4 @5xl:grid-cols-6">
            {albums.map((a) => (
              <AlbumCard key={a.listId} album={a} onOpen={() => onAlbum(a)} showArtist={false} />
            ))}
          </div>
        </Shelf>
      )}
    </div>
  );
}

function AlbumView({ album, ownLists, onBack, onArtist }: { album: Album; ownLists: PlaylistView[]; onBack: () => void; onArtist: (name: string) => void }) {
  const [data, setData] = useState<{ tracks?: Track[]; error?: string } | null>(null);
  useEffect(() => {
    void openAlbum(album.listId).then(setData);
  }, [album.listId]);
  const tracks = data?.tracks ?? [];
  const total = tracks.reduce((s, t) => s + (t.durationSec ?? 0), 0);
  return (
    <div className="space-y-8">
      <BackButton onBack={onBack} />
      <div className="anim-up flex flex-col gap-6 sm:flex-row sm:items-end">
        <Cover src={squareThumb(album.thumb)} className="size-44 shrink-0 rounded-xl shadow-[var(--pop-shadow)]" />
        <div className="min-w-0">
          <p className="text-[12px] uppercase tracking-[0.08em] text-muted">Album</p>
          <h2 className="mt-1 text-[30px] font-semibold leading-tight tracking-[-0.02em]">{album.title}</h2>
          <p className="mt-1.5 text-[13.5px] text-muted">
            {album.artist && (
              <button type="button" onClick={() => onArtist(album.artist)} className="text-ink hover:underline">
                {album.artist}
              </button>
            )}
            {album.year && ` · ${album.year}`}
            {data?.tracks && ` · ${tracks.length} songs`}
            {total > 0 && ` · ${Math.round(total / 60)} min`}
          </p>
          <div className="mt-4">
            <PlayButtons tracks={tracks} source={album.title} />
          </div>
        </div>
      </div>
      {data === null && <p className="text-[13.5px] text-muted">Loading songs…</p>}
      {data?.error && <p className="text-[13.5px] text-negative">{data.error}</p>}
      {data?.tracks && <TrackList tracks={tracks} source={album.title} ownLists={ownLists} numbered empty={<EmptyState icon={ListMusic} title="No songs" text="This album has no songs that can be played here." />} />}
    </div>
  );
}

function PlayAll({ onPlay, count, label = "Play all" }: { onPlay: () => void; count: number; label?: string }) {
  return (
    <div className="flex items-center justify-between pb-2">
      <p className="text-[13px] text-muted">
        {count} song{count === 1 ? "" : "s"}
      </p>
      <button type="button" onClick={onPlay} className="btn-ghost h-9 px-3 text-[14px]">
        <Play className="size-4" strokeWidth={1.75} /> {label}
      </button>
    </div>
  );
}

function TrackList({
  tracks,
  ownLists,
  header,
  empty,
  playlistId,
  source,
  numbered,
}: {
  tracks: Track[];
  source?: string;
  ownLists: PlaylistView[];
  header?: React.ReactNode;
  empty: React.ReactNode;
  playlistId?: number;
  numbered?: boolean;
}) {
  const m = useMusic();
  if (!tracks.length) return empty ? <div className="card">{empty}</div> : null;
  return (
    <div>
      {header}
      <ul className="border-t border-line">
        {tracks.map((t, i) => (
          <TrackRow key={t.videoId} track={t} number={numbered ? i + 1 : undefined} onPlay={() => m.playTracks(tracks, i, source)} ownLists={ownLists} playlistId={playlistId} />
        ))}
      </ul>
    </div>
  );
}

function TrackRow({ track, onPlay, ownLists, playlistId, number }: { track: Track; onPlay: () => void; ownLists: PlaylistView[]; playlistId?: number; number?: number }) {
  const m = useMusic();
  const now = m.current?.videoId === track.videoId;
  const fav = m.favIds.has(track.videoId);
  const nice = tidySong(track.title, track.channel);
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const menu = useRef<HTMLDetailsElement>(null);

  function add(id: number) {
    if (menu.current) menu.current.open = false;
    start(async () => {
      const r = await addToPlaylist(id, track);
      setMsg(r?.error ?? r?.message ?? null);
      window.setTimeout(() => setMsg(null), 3000);
    });
  }

  return (
    <li className="group flex items-center gap-3 border-b border-line py-2 sm:gap-4">
      {number !== undefined && <span className="w-5 shrink-0 text-right text-[12.5px] tabular-nums text-faint">{number}</span>}
      <button type="button" onClick={onPlay} className="relative shrink-0" title="Play">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbOf(track.videoId)} alt="" loading="lazy" className="size-10 rounded-md object-cover" />
        <span className={cn("absolute inset-0 grid place-items-center rounded-md bg-black/35 text-white transition-opacity", now ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
          {now && m.playing ? <span className="text-[10px] font-medium">Playing</span> : <Play className="size-4" fill="currentColor" />}
        </span>
      </button>
      <button type="button" onClick={onPlay} className="min-w-0 flex-1 text-left">
        <p className={cn("truncate text-[14px]", now && "text-accent")}>{nice.song}</p>
        <p className="truncate text-[12.5px] text-muted">{msg ?? nice.artist}</p>
      </button>
      <span className="hidden w-12 text-right text-[12.5px] tabular-nums text-muted sm:block">{formatDuration(track.durationSec)}</span>
      <button
        type="button"
        onClick={() => m.toggleFavourite(track)}
        className={cn("grid size-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-subtle", fav ? "text-[var(--spark)]" : "text-muted hover:text-ink")}
        title={fav ? "Remove from Favourites" : "Add to Favourites"}
      >
        <Heart className="size-4" strokeWidth={1.75} fill={fav ? "currentColor" : "none"} />
      </button>
      {playlistId ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => start(async () => void (await removeFromPlaylist(playlistId, track.videoId)))}
          className="grid size-9 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink"
          title="Remove from this playlist"
        >
          <X className="size-4" strokeWidth={1.75} />
        </button>
      ) : (
        ownLists.length > 0 && (
          <details ref={menu} className="relative shrink-0">
            <summary
              className="grid size-9 cursor-pointer list-none place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink [&::-webkit-details-marker]:hidden"
              title="Add to a playlist"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ListPlus className="size-4" strokeWidth={1.75} />}
            </summary>
            <div className="card absolute right-0 top-full z-20 mt-1 w-52 p-1.5">
              <p className="px-2.5 pb-1 pt-1.5 text-[12px] text-muted">Add to playlist</p>
              {ownLists.map((p) => (
                <button key={p.id} type="button" onClick={() => add(p.id)} className="block w-full truncate rounded-lg px-2.5 py-2 text-left text-[14px] hover:bg-subtle">
                  {p.name}
                </button>
              ))}
            </div>
          </details>
        )
      )}
    </li>
  );
}

function Playlists({ playlists, onOpen }: { playlists: PlaylistView[]; onOpen: (id: number) => void }) {
  const m = useMusic();
  const [adding, setAdding] = useState<"own" | "link" | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setAdding("own")} className="btn-ghost h-10 border border-line px-3.5 text-[14px]">
          <Plus className="size-4" strokeWidth={1.75} /> New playlist
        </button>
        <button type="button" onClick={() => setAdding("link")} className="btn-ghost h-10 border border-line px-3.5 text-[14px]">
          <Link2 className="size-4" strokeWidth={1.75} /> Paste YouTube Music link
        </button>
      </div>

      {playlists.length === 0 ? (
        <div className="card">
          <EmptyState icon={ListMusic} title="No playlists yet" text="Make your own playlist, or paste a playlist link from YouTube Music." />
        </div>
      ) : (
        <div className="grid gap-3 @lg:grid-cols-2 @3xl:grid-cols-3">
          {playlists.map((p) => (
            <div key={p.id} className="card card-hover flex items-center gap-3 p-4">
              <button type="button" onClick={() => onOpen(p.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-subtle">
                  {p.ytListId ? <Link2 className="size-5 text-muted" strokeWidth={1.75} /> : <ListMusic className="size-5 text-muted" strokeWidth={1.75} />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium">{p.name}</span>
                  <span className="block text-[12.5px] text-muted">
                    {p.ytListId ? "From YouTube" : `${p.tracks.length} song${p.tracks.length === 1 ? "" : "s"}`}
                  </span>
                </span>
              </button>
              <button
                type="button"
                disabled={!p.ytListId && p.tracks.length === 0}
                onClick={() => (p.ytListId ? m.playList(p.ytListId, p.name) : m.playTracks(p.tracks, 0, p.name))}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition hover:opacity-90 disabled:opacity-40"
                title="Play"
              >
                <Play className="size-4 translate-x-px" fill="currentColor" />
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={adding !== null} onClose={() => setAdding(null)} title={adding === "link" ? "Paste a playlist link" : "New playlist"}>
        <NewPlaylistForm withLink={adding === "link"} onDone={() => setAdding(null)} />
      </Modal>
    </div>
  );
}

function NewPlaylistForm({ withLink, onDone }: { withLink: boolean; onDone: () => void }) {
  const [state, action] = useActionState(createPlaylist, undefined);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);

  return (
    <form action={action} autoComplete="off" className="space-y-4">
      {withLink && (
        <div>
          <label className="label" htmlFor="pl-link">
            Playlist link
          </label>
          <input id="pl-link" name="link" className="input" placeholder="https://music.youtube.com/playlist?list=…" autoComplete="off" required />
          <p className="mt-1.5 text-[12.5px] text-muted">
            In YouTube Music, open the playlist, tap Share, then Copy link. It must be a public or unlisted playlist.
          </p>
        </div>
      )}
      <div>
        <label className="label" htmlFor="pl-name">
          Name
        </label>
        <input id="pl-name" name="name" className="input" maxLength={80} placeholder={withLink ? "e.g. My YT Music mix" : "e.g. Study songs"} autoComplete="off" required />
      </div>
      <FormError message={state?.error} />
      <SubmitButton>{withLink ? "Add playlist" : "Create playlist"}</SubmitButton>
    </form>
  );
}

function PlaylistDetail({ list, ownLists, onBack }: { list: PlaylistView; ownLists: PlaylistView[]; onBack: () => void }) {
  const m = useMusic();
  const [deleting, start] = useTransition();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <button type="button" onClick={onBack} className="btn-ghost h-9 px-2" title="Back to playlists">
            <ArrowLeft className="size-4" strokeWidth={1.75} />
          </button>
          <h2 className="title-section truncate">{list.name}</h2>
        </div>
        <ConfirmDelete
          label="Delete playlist"
          pending={deleting}
          onConfirm={() =>
            start(async () => {
              await deletePlaylist(list.id);
              onBack();
            })
          }
        />
      </div>

      {list.ytListId ? (
        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <p className="max-w-md text-[14px] text-muted">This playlist plays straight from YouTube. To change its songs, edit it in YouTube Music.</p>
          <button type="button" onClick={() => m.playList(list.ytListId!, list.name)} className="btn-primary">
            <Play className="size-4" fill="currentColor" /> Play
          </button>
        </div>
      ) : (
        <TrackList
          tracks={list.tracks}
          source={list.name}
          ownLists={ownLists}
          playlistId={list.id}
          header={list.tracks.length > 0 ? <PlayAll onPlay={() => m.playTracks(list.tracks, 0, list.name)} count={list.tracks.length} /> : null}
          empty={<EmptyState icon={ListMusic} title="This playlist is empty" text="Search a song, then tap the add-to-playlist button next to it." />}
        />
      )}
    </div>
  );
}
