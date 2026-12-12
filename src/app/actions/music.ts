"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { findLyrics, searchYouTube, SearchError, youtubeSuggestions, type Lyrics } from "@/lib/music";
import { parseListId, VIDEO_ID, type Track } from "@/lib/music-types";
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

export async function searchMusic(query: string): Promise<{ tracks?: Track[]; error?: string }> {
  await requireUser();
  const q = String(query ?? "").trim();
  if (!q) return { tracks: [] };
  try {
    return { tracks: await searchYouTube(q) };
  } catch (e) {
    return { error: e instanceof SearchError ? e.message : "Search failed. Check your internet connection." };
  }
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
async function tidyTracks() {
  await db.musicTrack.deleteMany({ where: { favourite: false, items: { none: {} } } });
}
