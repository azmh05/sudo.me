"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { findLyrics, getAlbumTracks, getLastPlayed, getQuickPicks, searchAlbums, searchYouTube, SearchError, youtubeSuggestions, type Lyrics } from "@/lib/music";
import { parseListId, tidySong, VIDEO_ID, type Album, type Track } from "@/lib/music-types";
import type { ActionResult } from "@/lib/types";

function done(message?: string): ActionResult {
  revalidatePath("/", "layout");
  return { ok: true, message };
}

// Checks a song sent from the browser before it is saved.
function cleanTrack(t: Track): Track | null {
  if (!t || typeof t.videoId !== "string" || !VIDEO_ID.test(t.videoId)) return null;
  const dur = Number(t.durationSec);
  return {
    videoId: t.videoId,
    title: String(t.title ?? "").trim().slice(0, 200) || "Untitled",
    channel: String(t.channel ?? "").trim().slice(0, 120),
    durationSec: Number.isInteger(dur) && dur >= 0 && dur < 360000 ? dur : null,
  };
}

async function saveTrack(t: Track) {
  return db.musicTrack.upsert({
    where: { videoId: t.videoId },
    create: t,
    update: { title: t.title, channel: t.channel, ...(t.durationSec != null ? { durationSec: t.durationSec } : {}) },
  });
}

const failed = (e: unknown) => (e instanceof SearchError ? e.message : "Search failed. Check your internet connection.");

// Songs and albums for the search box.
export async function searchMusic(query: string): Promise<{ tracks?: Track[]; albums?: Album[]; error?: string }> {
  await requireUser();
  const q = String(query ?? "").trim();
  if (!q) return { tracks: [], albums: [] };
  try {
    const [tracks, albums] = await Promise.all([searchYouTube(q), searchAlbums(q).catch(() => [] as Album[])]);
    return { tracks, albums };
  } catch (e) {
    return { error: failed(e) };
  }
}

// An artist's page: their top songs and albums.
export async function openArtist(name: string): Promise<{ tracks?: Track[]; albums?: Album[]; error?: string }> {
  await requireUser();
  const n = String(name ?? "").trim().slice(0, 100);
  if (!n) return { tracks: [], albums: [] };
  try {
    const [tracks, albums] = await Promise.all([searchYouTube(n), searchAlbums(n).catch(() => [] as Album[])]);
    // Albums by this artist first.
    const own = albums.filter((a) => a.artist.toLowerCase() === n.toLowerCase());
    return { tracks, albums: own.length ? own : albums };
  } catch (e) {
    return { error: failed(e) };
  }
}

// The songs of one album, in order.
export async function openAlbum(listId: string): Promise<{ tracks?: Track[]; error?: string }> {
  await requireUser();
  const id = String(listId ?? "");
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(id)) return { error: "That album isn't valid." };
  try {
    return { tracks: await getAlbumTracks(id) };
  } catch (e) {
    return { error: failed(e) };
  }
}

// The Music home page: Quick picks from what you play, plus songs and albums like your last song.
export type MusicHome = { quickPicks: Track[]; because: { seed: Track; artist: string; tracks: Track[]; albums: Album[] } | null };
export async function getMusicHome(withSuggestions: boolean): Promise<MusicHome> {
  await requireUser();
  const [quickPicks, last] = await Promise.all([getQuickPicks(), getLastPlayed()]);
  if (!withSuggestions || !last) return { quickPicks, because: null };
  const { artist } = tidySong(last.title, last.channel);
  try {
    const [found, albums] = await Promise.all([searchYouTube(artist), searchAlbums(artist).catch(() => [] as Album[])]);
    const tracks = found.filter((t) => t.videoId !== last.videoId).slice(0, 10);
    return { quickPicks, because: { seed: last, artist, tracks, albums: albums.slice(0, 8) } };
  } catch {
    return { quickPicks, because: null };
  }
}

// Remembers that a song was played (for Quick picks). Not shown in the activity log.
export async function notePlay(track: Track): Promise<void> {
  await requireUser();
  const t = cleanTrack(track);
  if (!t) return;
  await db.musicTrack.upsert({
    where: { videoId: t.videoId },
    create: { ...t, playCount: 1, lastPlayedAt: new Date() },
    update: { playCount: { increment: 1 }, lastPlayedAt: new Date() },
  });
}

// "Up next": more songs like this one, added when the list runs out.
export async function moreLike(track: Track, skip: string[]): Promise<Track[]> {
  await requireUser();
  const t = cleanTrack(track);
  if (!t) return [];
  const seen = new Set((Array.isArray(skip) ? skip : []).map(String));
  const { artist } = tidySong(t.title, t.channel);
  const found = await searchYouTube(artist).catch(() => [] as Track[]);
  return found.filter((x) => !seen.has(x.videoId)).slice(0, 10);
}

// Words to show while you type in the search box. Doesn't use the daily search limit.
export async function suggestMusic(query: string): Promise<string[]> {
  await requireUser();
  return youtubeSuggestions(String(query ?? ""));
}

// Lyrics for the song pop-up. Null = no lyrics found.
export async function getLyrics(song: string, artist: string, durationSec: number | null): Promise<Lyrics | null> {
  await requireUser();
  const s = String(song ?? "").trim().slice(0, 200);
  const a = String(artist ?? "").trim().slice(0, 120);
  if (!s) return null;
  const d = Number(durationSec);
  return findLyrics(s, a, Number.isFinite(d) && d > 0 ? Math.round(d) : null).catch(() => null);
}

// Your own playlists (not linked YouTube ones), for "Add to playlist" in the song pop-up.
export async function listOwnPlaylists(): Promise<{ id: number; name: string }[]> {
  await requireUser();
  return db.musicPlaylist.findMany({ where: { ytListId: null }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } });
}

export async function setFavourite(track: Track, favourite: boolean): Promise<ActionResult> {
  await requireUser();
  const t = cleanTrack(track);
  if (!t) return { error: "That song isn't valid." };
  if (favourite) {
    await db.musicTrack.upsert({
      where: { videoId: t.videoId },
      create: { ...t, favourite: true, favAt: new Date() },
      update: { favourite: true, favAt: new Date() },
    });
  } else {
    await db.musicTrack.updateMany({ where: { videoId: t.videoId }, data: { favourite: false, favAt: null } });
    await tidyTracks();
  }
  return done(favourite ? "Added to Favourites." : "Removed from Favourites.");
}

export async function createPlaylist(_prev: ActionResult, fd: FormData): Promise<ActionResult> {
  await requireUser();
  const name = String(fd.get("name") ?? "").trim();
  const link = String(fd.get("link") ?? "").trim();
  if (name.length > 80) return { error: "That name is too long." };
  let ytListId: string | null = null;
  if (link) {
    ytListId = parseListId(link);
    if (!ytListId) return { error: "That link doesn't look like a YouTube or YouTube Music playlist link (it should have \"list=\" in it)." };
  }
  if (!name) return { error: "Please give the playlist a name." };
  const p = await db.musicPlaylist.create({ data: { name, ytListId } });
  return { ...done(ytListId ? "Linked playlist added." : "Playlist created."), id: p.id };
}

export async function deletePlaylist(id: number): Promise<ActionResult> {
  await requireUser();
  await db.musicPlaylist.delete({ where: { id: Number(id) } });
  await tidyTracks();
  return done("Playlist deleted.");
}

export async function addToPlaylist(playlistId: number, track: Track): Promise<ActionResult> {
  await requireUser();
  const t = cleanTrack(track);
  if (!t) return { error: "That song isn't valid." };
  const list = await db.musicPlaylist.findUnique({ where: { id: Number(playlistId) } });
  if (!list || list.ytListId) return { error: "Choose one of your own playlists." };
  const saved = await saveTrack(t);
  await db.musicPlaylistItem.upsert({
    where: { playlistId_trackId: { playlistId: list.id, trackId: saved.id } },
    create: { playlistId: list.id, trackId: saved.id },
    update: {},
  });
  return done(`Added to ${list.name}.`);
}

export async function removeFromPlaylist(playlistId: number, videoId: string): Promise<ActionResult> {
  await requireUser();
  const track = await db.musicTrack.findUnique({ where: { videoId: String(videoId) } });
  if (track) await db.musicPlaylistItem.deleteMany({ where: { playlistId: Number(playlistId), trackId: track.id } });
  await tidyTracks();
  return done("Removed.");
}

// Forget songs that are no longer a favourite or in any playlist.
// Songs played in the last 90 days are kept for Quick picks.
async function tidyTracks() {
  const old = new Date(Date.now() - 90 * 86_400_000);
  await db.musicTrack.deleteMany({
    where: { favourite: false, items: { none: {} }, OR: [{ lastPlayedAt: null }, { lastPlayedAt: { lt: old } }] },
  });
}
