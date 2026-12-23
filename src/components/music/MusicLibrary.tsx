"use client";

import Link from "next/link";
import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  ArrowLeft,
  AudioLines,
  ChevronRight,
  Clock,
  Cloud,
  Disc3,
  Guitar,
  Heart,
  HeartOff,
  House,
  Link2,
  ListMusic,
  ListPlus,
  Loader2,
  MicVocal,
  Moon,
  Music as MusicIcon,
  Pause,
  Play,
  Plus,
  Search,
  Shuffle,
  Target,
  X,
  Zap,
} from "lucide-react";
import { addToPlaylist, createPlaylist, deletePlaylist, getLyrics, openAlbum, openArtist, removeFromPlaylist, searchMusic } from "@/app/actions/music";
import { ConfirmDelete, FormError, Modal } from "@/components/Modal";
import { SubmitButton } from "@/components/SubmitButton";
import { EmptyState } from "@/components/ui";
import { formatDuration, thumbOf, tidySong, type Album, type PlaylistView, type Track } from "@/lib/music-types";
import { cn } from "@/lib/utils";
import { Actions, Box, MainButton, SoftButton, Tile } from "../panes/parts";
import { PanesPage, Widget, WidgetRows, type PaneItem, type PaneView } from "../panes/PanesPage";
import { useMusic } from "./MusicProvider";
import { rememberSearch, SearchSuggest } from "./SearchSuggest";

type Over = { kind: "results" } | { kind: "artist"; name: string } | { kind: "album"; album: Album } | null;

// Kept while you move between pages, so going back to Music shows the same results.
let lastAlbums: Album[] = [];

const MOODS = [
  { label: "Chill", q: "chill songs", icon: Cloud, color: "#32ade6" },
  { label: "Focus", q: "lofi focus music", icon: Target, color: "#ff9500" },
  { label: "Workout", q: "workout songs", icon: Zap, color: "#ff3b30" },
  { label: "Malay", q: "lagu melayu terbaru", icon: MusicIcon, color: "#34c759" },
  { label: "Indie", q: "indie pop songs", icon: Guitar, color: "#af52de" },
  { label: "Sleep", q: "sleep music calm", icon: Moon, color: "#5856d6" },
];
const LIST_COLORS = ["#5856d6", "#ff9500", "#c2185b", "#2f3e5c", "#1f9d62"];

const shuffled = <T,>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const squareThumb = (url: string | null) => url?.replace(/\/(hq|sd|maxres)default\.jpg/, "/mqdefault.jpg") ?? null;

export function MusicLibrary({ picks, recent, favourites, playlists, canSearch }: { picks: Track[]; recent: Track[]; favourites: Track[]; playlists: PlaylistView[]; canSearch: boolean }) {
  const m = useMusic();
  const [over, setOver] = useState<Over>(null);
  const [albums, setAlbums] = useState<Album[]>(lastAlbums);
  const [q, setQ] = useState(m.query);
  const [error, setError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [adding, setAdding] = useState<"own" | "link" | null>(null);
  const closeAdding = useCallback(() => setAdding(null), []);
  const leave = useCallback(() => setOver(null), []);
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
      setOver({ kind: "results" });
    });
  }

  // Every saved song once (Favourites and your own playlists), for suggestions.
  const saved = [...favourites, ...ownLists.flatMap((p) => p.tracks)].filter(
    (t, i, all) => all.findIndex((x) => x.videoId === t.videoId) === i,
  );

  const openArtistPage = (name: string) => setOver({ kind: "artist", name });
  const openAlbumPage = (album: Album) => setOver({ kind: "album", album });

  // One list of songs per view, so each keeps its own order.
  const songs = (view: string, source: string, tracks: Track[], playlistId?: number): PaneItem[] =>
    tracks.map((t, i) => {
      const { song, artist } = tidySong(t.title, t.channel);
      const now = m.current?.videoId === t.videoId;
      const play = () => (now ? m.toggle() : m.playTracks(tracks, i, source));
      return {
        id: `${view}:${t.videoId}`,
        title: song,
        sub: artist,
        lead: <PlayCover track={t} onPlay={play} />,
        right: now ? (
          <AudioLines className="size-[18px] text-accent group-data-[on]:text-white" aria-label="Playing now" />
        ) : (
          <span className="text-[13px] tabular-nums text-muted group-data-[on]:text-white">{formatDuration(t.durationSec)}</span>
        ),
        views: [view],
        detail: () => <SongDetail track={t} onPlay={play} ownLists={ownLists} playlistId={playlistId} onArtist={openArtistPage} />,
      };
    });

  const items = [
    ...songs("home", "Quick picks", picks),
    ...songs("fav", "Favourites", favourites),
    ...songs("recent", "Recently played", recent),
    ...ownLists.flatMap((p) => songs(`p${p.id}`, p.name, p.tracks, p.id)),
  ];
  const playRow = (tracks: Track[], source: string, extra?: React.ReactNode) =>
    (tracks.length > 0 || extra) && (
      <div className="flex flex-wrap items-center gap-1.5">
        {tracks.length > 0 && (
          <>
            <button type="button" onClick={() => m.playTracks(tracks, 0, source)} className={SMALL_BTN}><Play className="size-3.5" fill="currentColor" /> Play all</button>
            <button type="button" onClick={() => m.playTracks(shuffled(tracks), 0, source)} className={SMALL_BTN}><Shuffle className="size-3.5" /> Shuffle</button>
          </>
        )}
        {extra}
      </div>
    );

  const listView = (p: PlaylistView, i: number): PaneView => ({
    id: `p${p.id}`,
    label: p.name,
    icon: p.ytListId ? Link2 : ListMusic,
    color: LIST_COLORS[i % LIST_COLORS.length],
    count: p.ytListId ? "" : p.tracks.length,
    ...(p.ytListId
      ? { wide: <LinkedPlaylist list={p} /> }
      : { above: playRow(p.tracks, p.name, <DeletePlaylist list={p} />), empty: "This playlist is empty. Search a song, then use “Add to playlist”." }),
  });

  const notes = (
    <>
      {error && <p className="text-[13px] text-negative">{error}</p>}
      {!canSearch && (
        <p className="text-[13px] text-muted">
          To search songs, add a free YouTube API key to your <code>.env</code> file (see README.md, &quot;Music: YouTube API key&quot;). Linked playlists still work without it.
        </p>
      )}
    </>
  );

  return (
    <>
      <PanesPage
        title="Music"
        status={
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(q);
            }}
            autoComplete="off"
            className="flex w-full min-w-0 max-w-[420px] flex-1 basis-[240px] gap-2"
          >
            <SearchSuggest
              value={q}
              onChange={setQ}
              onSearch={runSearch}
              onPlaySaved={(t) => m.playTracks([t], 0, "Your songs")}
              saved={saved}
              disabled={!canSearch}
            />
            {searching && <Loader2 className="size-5 shrink-0 animate-spin self-center text-muted" aria-label="Searching" />}
          </form>
        }
        actions={
          <>
            <SoftButton onClick={() => setAdding("link")}><Link2 /> Paste link</SoftButton>
            <MainButton onClick={() => setAdding("own")}><Plus /> New playlist</MainButton>
          </>
        }
        view="home"
        override={
          over && (
            <div className="space-y-6">
              {error && <p className="text-[13px] text-negative">{error}</p>}
              {over.kind === "artist" && <ArtistView key={over.name} name={over.name} ownLists={ownLists} onBack={m.results ? () => setOver({ kind: "results" }) : leave} onAlbum={openAlbumPage} />}
              {over.kind === "album" && <AlbumView key={over.album.listId} album={over.album} ownLists={ownLists} onBack={m.results ? () => setOver({ kind: "results" }) : leave} onArtist={openArtistPage} />}
              {over.kind === "results" && <Results query={m.query} tracks={m.results ?? []} albums={albums} ownLists={ownLists} onArtist={openArtistPage} onAlbum={openAlbumPage} onBack={leave} />}
            </div>
          )
        }
        onLeaveOverride={leave}
        tiles={[
          { id: "home", label: "Home", icon: House, color: "#fa2d48", above: <div className="space-y-2">{notes}{playRow(picks, "Quick picks")}</div>, empty: "Play a few songs and the ones you play most show up here." },
          { id: "fav", label: "Favourites", icon: Heart, color: "#ff2d55", above: playRow(favourites, "Favourites"), empty: "No favourites yet. Search a song and click the heart to keep it here." },
          { id: "recent", label: "Recent", icon: Clock, color: "#30b0c7", above: playRow(recent, "Recently played"), empty: "Songs you play are listed here." },
          ...(m.results ? [{ id: "results", label: "Results", icon: Search, color: "#007aff", count: m.results.length, onSelect: () => setOver({ kind: "results" }) }] : []),
        ]}
        groups={[
          { title: "Playlists", views: playlists.map(listView) },
          { title: "Mood", views: canSearch ? MOODS.map((c) => ({ id: `mood-${c.label}`, label: c.label, icon: c.icon, color: c.color, count: "", onSelect: () => runSearch(c.q) })) : [] },
        ]}
        items={items}
        widgets={
          <>
            <NowWidget first={recent[0] ?? picks[0]} />
            <Widget wide icon={Heart} title="Favourites" color="var(--negative)">
              <WidgetRows columns ids={favourites.slice(0, 4).map((t) => `fav:${t.videoId}`)} empty="Search a song and click the heart to keep it here." />
            </Widget>
            <Widget wide icon={ListMusic} title="Playlists" color="var(--violet)">
              {playlists.length ? (
                <div className="mt-4 grid grid-cols-4">
                  {playlists.slice(0, 4).map((p, i) => (
                    <Link key={p.id} href={`/music?view=p${p.id}`} scroll={false} onClick={leave} className="group flex min-w-0 flex-col items-center gap-2 px-1 text-[12.5px] font-medium">
                      <span className="transition group-hover:scale-105"><Tile icon={p.ytListId ? Link2 : ListMusic} color={LIST_COLORS[i % LIST_COLORS.length]} size={60} /></span>
                      <span className="w-full truncate text-center">{p.name}</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="mt-3.5 text-muted">Make your own playlist, or paste a playlist link from YouTube Music.</p>
              )}
            </Widget>
            <Widget wide icon={Clock} title="Recent" color="var(--teal)">
              <WidgetRows columns ids={recent.slice(0, 4).map((t) => `recent:${t.videoId}`)} empty="Songs you play are listed here." />
            </Widget>
          </>
        }
      />
      <Modal open={adding !== null} onClose={closeAdding} title={adding === "link" ? "Paste a playlist link" : "New playlist"}>
        <NewPlaylistForm withLink={adding === "link"} onDone={closeAdding} />
      </Modal>
    </>
  );
}

const SMALL_BTN = "btn h-[30px] bg-fill !px-2.5 text-[13px] widgets:rounded-full";

// The picture in a song's row: click it to play straight away.
function PlayCover({ track, onPlay }: { track: Track; onPlay: () => void }) {
  const m = useMusic();
  const now = m.current?.videoId === track.videoId;
  return (
    <button type="button" onClick={onPlay} aria-label={now && m.playing ? "Pause" : "Play"} className="relative block size-9 overflow-hidden rounded-[7px] bg-fill">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumbOf(track.videoId)} alt="" loading="lazy" className="size-full object-cover" />
      <span className="absolute inset-0 grid place-items-center bg-black/40 text-white opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100">
        {now && m.playing ? <Pause className="size-4" fill="currentColor" /> : <Play className="size-4" fill="currentColor" />}
      </span>
    </button>
  );
}

function SongDetail({ track, onPlay, ownLists, playlistId, onArtist }: { track: Track; onPlay: () => void; ownLists: PlaylistView[]; playlistId?: number; onArtist: (name: string) => void }) {
  const m = useMusic();
  const [lyrics, setLyrics] = useState(false);
  const [busy, start] = useTransition();
  const { song, artist } = tidySong(track.title, track.channel);
  const now = m.current?.videoId === track.videoId;
  const fav = m.favIds.has(track.videoId);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://i.ytimg.com/vi/${track.videoId}/hqdefault.jpg`} alt="" className="mx-auto block aspect-square w-[220px] max-w-full rounded-[18px] bg-fill object-cover shadow-[0_18px_40px_rgb(0_0_0/0.22)]" />
      <h2 className="mt-5 text-center text-[23px] font-bold leading-[1.2] tracking-[-0.025em]">{song}</h2>
      <p className="mt-0.5 text-center text-muted">{artist}</p>
      <div className="my-4 grid grid-cols-2 gap-2">
        <MainButton onClick={onPlay}>{now && m.playing ? <><Pause /> Pause</> : <><Play /> Play</>}</MainButton>
        <SoftButton onClick={() => setLyrics(!lyrics)} aria-expanded={lyrics}><MicVocal /> {lyrics ? "Hide lyrics" : "View lyrics"}</SoftButton>
        <SoftButton onClick={() => m.toggleFavourite(track)}>{fav ? <><HeartOff /> Remove favourite</> : <><Heart /> Add favourite</>}</SoftButton>
        {playlistId ? (
          <SoftButton disabled={busy} onClick={() => start(async () => void (await removeFromPlaylist(playlistId, track.videoId)))}><X /> Remove from list</SoftButton>
        ) : (
          <PlaylistMenu track={track} ownLists={ownLists} />
        )}
      </div>
      {lyrics && <LyricsBox song={song} artist={artist} durationSec={track.durationSec} />}
      <Box>
        <button type="button" onClick={() => onArtist(artist)} className="flex min-h-[50px] w-full items-center gap-2.5 px-3.5 text-left font-medium text-accent hover:bg-fill">
          <Disc3 className="size-[18px]" strokeWidth={1.9} /> Songs and albums by {artist}
        </button>
      </Box>
    </>
  );
}

function LyricsBox({ song, artist, durationSec }: { song: string; artist: string; durationSec: number | null }) {
  const [text, setText] = useState<string | null>();
  useEffect(() => {
    let live = true;
    getLyrics(song, artist, durationSec)
      .catch(() => null)
      .then((l) => live && setText(l?.plain ?? l?.synced?.map((x) => x.line).join("\n") ?? null));
    return () => {
      live = false;
    };
  }, [song, artist, durationSec]);
  return (
    <Box>
      <p className={cn("whitespace-pre-line px-[18px] py-4 leading-relaxed", !text && "text-muted")}>
        {text === undefined ? "Looking for the lyrics…" : text ?? "No lyrics for this song yet."}
      </p>
      {text && <p className="px-[18px] pb-3 text-[11.5px] text-faint">Lyrics from LRCLIB</p>}
    </Box>
  );
}

function PlaylistMenu({ track, ownLists }: { track: Track; ownLists: PlaylistView[] }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (!ownLists.length) return <SoftButton disabled title="Make a playlist first"><ListPlus /> Add to playlist</SoftButton>;
  return (
    <label className="relative flex h-[34px] items-center justify-center gap-[7px] rounded-[9px] bg-fill px-3.5 text-[13.5px] font-medium focus-within:ring-2 focus-within:ring-accent widgets:rounded-full">
      {busy ? <Loader2 className="size-4 animate-spin" /> : <ListPlus className="size-4" />}
      <span className="truncate">{msg ?? "Add to playlist"}</span>
      <select
        value=""
        aria-label="Add to playlist"
        disabled={busy}
        onChange={(e) => {
          const id = Number(e.target.value);
          start(async () => {
            const r = await addToPlaylist(id, track);
            setMsg(r?.error ?? r?.message ?? null);
            window.setTimeout(() => setMsg(null), 3000);
          });
        }}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        <option value="" disabled>Pick a playlist</option>
        {ownLists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
  );
}

function DeletePlaylist({ list }: { list: PlaylistView }) {
  const [deleting, start] = useTransition();
  return <span className="ml-auto [&_button]:!h-[30px] [&_button]:!text-[13px]"><ConfirmDelete label="Delete" pending={deleting} onConfirm={() => start(async () => void (await deletePlaylist(list.id)))} /></span>;
}

function LinkedPlaylist({ list }: { list: PlaylistView }) {
  const m = useMusic();
  return (
    <div className="mx-auto max-w-[560px] py-6 text-center">
      <span className="inline-block"><Tile icon={ListMusic} color="#ff3b30" size={96} /></span>
      <h2 className="mt-4 text-[23px] font-bold tracking-[-0.025em]">{list.name}</h2>
      <p className="mx-auto mt-1 max-w-sm text-muted">This playlist plays straight from YouTube. To change its songs, edit it in YouTube Music.</p>
      <Actions>
        <MainButton onClick={() => m.playList(list.ytListId!, list.name)}><Play /> Play</MainButton>
      </Actions>
      <DeletePlaylist list={list} />
    </div>
  );
}

function NowWidget({ first }: { first?: Track }) {
  const m = useMusic();
  const cur = m.current?.videoId ? m.current : first;
  const live = !!m.current?.videoId;
  if (!cur) {
    return (
      <Widget wide icon={MusicIcon} title="Nothing playing" color="var(--negative)">
        <p className="mt-3.5 text-muted">Search a song or artist above to start.</p>
      </Widget>
    );
  }
  const { song, artist } = tidySong(cur.title, cur.channel);
  return (
    <Widget wide className="!text-white" style={{ background: "radial-gradient(circle at 75% 15%,#ff9f0a,#fa2d48 60%)" }}>
      <div className="flex h-full items-center gap-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://i.ytimg.com/vi/${cur.videoId}/hqdefault.jpg`} alt="" className="size-[124px] shrink-0 rounded-2xl bg-white/20 object-cover" />
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium">{live ? (m.playing ? "Playing" : "Paused") : "Last played"}</p>
          <p className="mt-0.5 truncate text-[21px] font-bold tracking-[-0.02em]">{song}</p>
          <p className="truncate">{artist}</p>
          <button
            type="button"
            onClick={() => (live ? m.setExpanded(true) : m.playTracks([first!], 0, "Recently played"))}
            className="mt-2.5 h-[34px] rounded-full bg-white px-3.5 text-[13.5px] font-medium text-[#1d1d1f]"
          >
            {live ? "Open song" : "Play again"}
          </button>
        </div>
      </div>
    </Widget>
  );
}

function Shelf({ title, action, children }: { title: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="anim-up">
      <div className="mb-3.5 flex items-baseline justify-between gap-4">
        <h2 className="text-[16px] font-semibold tracking-[-0.01em]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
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
  onBack,
}: {
  query: string;
  tracks: Track[];
  albums: Album[];
  ownLists: PlaylistView[];
  onArtist: (name: string) => void;
  onAlbum: (a: Album) => void;
  onBack: () => void;
}) {
  const m = useMusic();
  const artist = topArtist(query, tracks, albums);
  if (!tracks.length && !albums.length) return <EmptyState icon={Search} title="No songs found" text="Try other words, like the artist and song name." />;
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <BackButton onBack={onBack} />
        <h2 className="text-[20px] font-bold tracking-[-0.02em]">Results for “{query}”</h2>
      </div>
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

function TrackList({
  tracks,
  ownLists,
  empty,
  source,
  numbered,
}: {
  tracks: Track[];
  source?: string;
  ownLists: PlaylistView[];
  empty: React.ReactNode;
  numbered?: boolean;
}) {
  const m = useMusic();
  if (!tracks.length) return empty ? <div className="card">{empty}</div> : null;
  return (
    <div>
      <ul className="border-t border-line">
        {tracks.map((t, i) => (
          <TrackRow key={t.videoId} track={t} number={numbered ? i + 1 : undefined} onPlay={() => m.playTracks(tracks, i, source)} ownLists={ownLists} />
        ))}
      </ul>
    </div>
  );
}

function TrackRow({ track, onPlay, ownLists, number }: { track: Track; onPlay: () => void; ownLists: PlaylistView[]; number?: number }) {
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
      {ownLists.length > 0 && (
          <details ref={menu} className="relative shrink-0">
            <summary
              className="grid size-9 cursor-pointer list-none place-items-center rounded-full text-muted transition-colors hover:bg-subtle hover:text-ink [&::-webkit-details-marker]:hidden"
              title="Add to a playlist"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ListPlus className="size-4" strokeWidth={1.75} />}
            </summary>
            <div className="pop absolute right-0 top-full z-20 mt-1 w-52 p-1.5">
              <p className="px-2.5 pb-1 pt-1.5 text-[12px] text-muted">Add to playlist</p>
              {ownLists.map((p) => (
                <button key={p.id} type="button" onClick={() => add(p.id)} className="block w-full truncate rounded-lg px-2.5 py-2 text-left text-[14px] hover:bg-subtle">
                  {p.name}
                </button>
              ))}
            </div>
          </details>
      )}
    </li>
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
