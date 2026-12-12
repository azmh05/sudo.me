"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Heart, Link2, ListMusic, ListPlus, Loader2, Play, Plus, Search, X } from "lucide-react";
import { addToPlaylist, createPlaylist, deletePlaylist, removeFromPlaylist, searchMusic } from "@/app/actions/music";
import { ConfirmDelete, FormError, Modal } from "@/components/Modal";
import { SubmitButton } from "@/components/SubmitButton";
import { EmptyState } from "@/components/ui";
import { formatDuration, thumbOf, type PlaylistView, type Track } from "@/lib/music-types";
import { cn } from "@/lib/utils";
import { useMusic } from "./MusicProvider";
import { rememberSearch, SearchSuggest } from "./SearchSuggest";

type Tab = "results" | "favourites" | "playlists";

export function MusicLibrary({ favourites, playlists, canSearch }: { favourites: Track[]; playlists: PlaylistView[]; canSearch: boolean }) {
  const m = useMusic();
  const [tab, setTab] = useState<Tab>(m.results ? "results" : "favourites");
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
      m.setResults(text, r.tracks ?? []);
      setTab("results");
    });
  }

  // Every saved song once (Favourites and your own playlists), for suggestions.
  const saved = [...favourites, ...ownLists.flatMap((p) => p.tracks)].filter(
    (t, i, all) => all.findIndex((x) => x.videoId === t.videoId) === i,
  );

  const tabs: { id: Tab; label: string; icon?: React.ReactNode }[] = [
    ...(m.results ? [{ id: "results" as Tab, label: "Results" }] : []),
    { id: "favourites", label: "Favourites", icon: <Heart className="size-3.5" strokeWidth={2} /> },
    { id: "playlists", label: "Playlists", icon: <ListMusic className="size-3.5" strokeWidth={2} /> },
  ];

  const list = playlists.find((p) => p.id === openList) ?? null;

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch(q);
        }}
        autoComplete="off"
        className="flex gap-2.5"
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
      {error && <p className="-mt-3 text-[13.5px] text-negative">{error}</p>}
      {!canSearch && (
        <p className="-mt-3 text-[13.5px] text-muted">
          To search songs, add a free YouTube API key to your <code>.env</code> file (see README.md, &quot;Music: YouTube API key&quot;). Linked playlists still work without it.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setOpenList(null);
            }}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-[13.5px] transition-colors",
              tab === t.id ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:text-ink",
            )}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab === "results" && m.results && (
        <TrackList
          tracks={m.results}
          source="Search results"
          ownLists={ownLists}
          empty={<EmptyState icon={Search} title="No songs found" text="Try other words, like the artist and song name." />}
        />
      )}

      {tab === "favourites" && (
        <TrackList
          tracks={favourites}
          source="Favourites"
          ownLists={ownLists}
          header={favourites.length > 1 ? <PlayAll onPlay={() => m.playTracks(favourites, 0, "Favourites")} count={favourites.length} /> : null}
          empty={<EmptyState icon={Heart} title="No favourites yet" text="Search a song and tap the heart to keep it here." />}
        />
      )}

      {tab === "playlists" &&
        (list ? (
          <PlaylistDetail list={list} ownLists={ownLists} onBack={() => setOpenList(null)} />
        ) : (
          <Playlists playlists={playlists} onOpen={setOpenList} />
        ))}
    </div>
  );
}

function PlayAll({ onPlay, count, label = "Play all" }: { onPlay: () => void; count: number; label?: string }) {
  return (
    <div className="flex items-center justify-between px-3 pb-1 pt-2">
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
}: {
  tracks: Track[];
  source?: string;
  ownLists: PlaylistView[];
  header?: React.ReactNode;
  empty: React.ReactNode;
  playlistId?: number;
}) {
  const m = useMusic();
  if (!tracks.length) return <div className="card">{empty}</div>;
  return (
    <div className="card p-2">
      {header}
      <ul>
        {tracks.map((t, i) => (
          <TrackRow key={t.videoId} track={t} onPlay={() => m.playTracks(tracks, i, source)} ownLists={ownLists} playlistId={playlistId} />
        ))}
      </ul>
    </div>
  );
}

function TrackRow({ track, onPlay, ownLists, playlistId }: { track: Track; onPlay: () => void; ownLists: PlaylistView[]; playlistId?: number }) {
  const m = useMusic();
  const now = m.current?.videoId === track.videoId;
  const fav = m.favIds.has(track.videoId);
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
    <li className={cn("group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors sm:gap-4 sm:px-3", now ? "bg-subtle" : "hover:bg-subtle/60")}>
      <button type="button" onClick={onPlay} className="relative shrink-0" title="Play">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbOf(track.videoId)} alt="" loading="lazy" className="h-10 w-16 rounded-lg object-cover" />
        <span className={cn("absolute inset-0 grid place-items-center rounded-lg bg-black/30 text-white transition-opacity", now ? "opacity-100" : "opacity-0 group-hover:opacity-100")}>
          {now && m.playing ? <span className="text-[11px] font-medium">Playing</span> : <Play className="size-4" fill="currentColor" />}
        </span>
      </button>
      <button type="button" onClick={onPlay} className="min-w-0 flex-1 text-left">
        <p className={cn("truncate text-[14.5px]", now ? "font-semibold" : "font-medium")}>{track.title}</p>
        <p className="truncate text-[12.5px] text-muted">{msg ?? track.channel}</p>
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
