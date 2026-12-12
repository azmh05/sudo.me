// Music: reading your saved songs and playlists, and searching YouTube.
import { db } from "./db";
import type { PlaylistView, Track } from "./music-types";

const toTrack = (t: { videoId: string; title: string; channel: string; durationSec: number | null }): Track => ({
  videoId: t.videoId,
  title: t.title,
  channel: t.channel,
  durationSec: t.durationSec,
});

export async function getMusicLibrary(): Promise<{ favourites: Track[]; playlists: PlaylistView[] }> {
  const [favs, lists] = await Promise.all([
    db.musicTrack.findMany({ where: { favourite: true }, orderBy: { favAt: "desc" } }),
    db.musicPlaylist.findMany({
      orderBy: { createdAt: "asc" },
      include: { items: { orderBy: { addedAt: "asc" }, include: { track: true } } },
    }),
  ]);
  return {
    favourites: favs.map(toTrack),
    playlists: lists.map((p) => ({ id: p.id, name: p.name, ytListId: p.ytListId, tracks: p.items.map((i) => toTrack(i.track)) })),
  };
}

export async function getFavouriteIds(): Promise<string[]> {
  const rows = await db.musicTrack.findMany({ where: { favourite: true }, select: { videoId: true } });
  return rows.map((r) => r.videoId);
}

export const hasYouTubeKey = () => Boolean(process.env.YOUTUBE_API_KEY?.trim());

// ---- YouTube search ----
// One search costs 100 of the 10,000 free daily "units" (about 100 searches a day),
// so the same words searched again today come from this memory instead.
const cache = new Map<string, { day: string; tracks: Track[] }>();

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

// "PT1H2M5S" -> 3725
function isoDuration(iso: string | undefined): number | null {
  const m = iso?.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

export class SearchError extends Error {}

export async function searchYouTube(query: string): Promise<Track[]> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) throw new SearchError("Search needs a YouTube API key. See README.md, section \"Music: YouTube API key\".");

  const q = query.trim().replace(/\s+/g, " ").slice(0, 100);
  const day = new Date().toISOString().slice(0, 10);
  const hit = cache.get(q.toLowerCase());
  if (hit && hit.day === day) return hit.tracks;

  const search = new URL("https://www.googleapis.com/youtube/v3/search");
  search.search = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true", // only songs that are allowed to play outside YouTube
    maxResults: "15",
    q,
    key,
  }).toString();

  const res = await fetch(search, { cache: "no-store" });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { errors?: { reason?: string }[] } } | null;
    const reason = body?.error?.errors?.[0]?.reason;
    if (reason === "quotaExceeded") throw new SearchError("You've used today's free searches. Favourites and playlists still play. Search works again after 3 to 4 PM (Malaysia time).");
    if (res.status === 400 || res.status === 403) throw new SearchError("YouTube didn't accept the API key. Check YOUTUBE_API_KEY in your .env file.");
    throw new SearchError("YouTube search isn't working right now. Try again later.");
  }
  const data = (await res.json()) as {
    items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string } }[];
  };
  const found = (data.items ?? [])
    .filter((i) => i.id?.videoId)
    .map((i) => ({
      videoId: i.id!.videoId!,
      title: decodeEntities(i.snippet?.title ?? "Untitled").slice(0, 200),
      channel: decodeEntities(i.snippet?.channelTitle ?? "").replace(/ - Topic$/, "").slice(0, 120),
      durationSec: null as number | null,
    }));

  // Song lengths (costs only 1 unit).
  if (found.length) {
    const vids = new URL("https://www.googleapis.com/youtube/v3/videos");
    vids.search = new URLSearchParams({ part: "contentDetails", id: found.map((t) => t.videoId).join(","), key }).toString();
    const r = await fetch(vids, { cache: "no-store" }).catch(() => null);
    if (r?.ok) {
      const d = (await r.json()) as { items?: { id: string; contentDetails?: { duration?: string } }[] };
      const len = new Map((d.items ?? []).map((v) => [v.id, isoDuration(v.contentDetails?.duration)]));
      for (const t of found) t.durationSec = len.get(t.videoId) ?? null;
    }
  }

  if (cache.size > 200) cache.clear();
  cache.set(q.toLowerCase(), { day, tracks: found });
  return found;
}

// ---- Typing suggestions ----
// YouTube's own "as you type" words. This is a free public link that doesn't use your
// search limit. It isn't an official API, so if it ever stops working, suggestions from
// YouTube just won't appear (recent searches and saved songs still do).
const suggestCache = new Map<string, string[]>();

export async function youtubeSuggestions(query: string): Promise<string[]> {
  const q = query.trim().toLowerCase().slice(0, 100);
  if (!q) return [];
  const hit = suggestCache.get(q);
  if (hit) return hit;

  const url = new URL("https://suggestqueries.google.com/complete/search");
  url.search = new URLSearchParams({ client: "firefox", ds: "yt", hl: "en", ie: "utf-8", oe: "utf-8", q }).toString();
  try {
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(2500) });
    if (!res.ok) return [];
    let text = new TextDecoder("utf-8").decode(await res.arrayBuffer()).trim();
    // Some answers come wrapped like  window.google.ac.h([...])
    if (!text.startsWith("[")) text = text.slice(text.indexOf("(") + 1, text.lastIndexOf(")"));
    const data = JSON.parse(text) as [string, (string | [string, ...unknown[]])[]];
    const words = (Array.isArray(data?.[1]) ? data[1] : [])
      .map((s) => (Array.isArray(s) ? s[0] : s))
      .filter((s): s is string => typeof s === "string" && s.length > 0 && s.length <= 100)
      .slice(0, 8);
    if (suggestCache.size > 500) suggestCache.clear();
    suggestCache.set(q, words);
    return words;
  } catch {
    return [];
  }
}

// ---- Lyrics ----
// From LRCLIB (lrclib.net): free, no key. Popular songs usually have lyrics; some don't.
export type Lyrics = { synced: { at: number; line: string }[] | null; plain: string | null };
type LrcRow = { trackName?: string; artistName?: string; duration?: number; instrumental?: boolean; plainLyrics?: string | null; syncedLyrics?: string | null };
const lyricsCache = new Map<string, Lyrics | null>();

// "[01:02.50] some words" -> { at: 62.5, line: "some words" }
function parseLrc(lrc: string) {
  const out: { at: number; line: string }[] = [];
  for (const raw of lrc.split(/\r?\n/)) {
    const m = raw.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    if (m) out.push({ at: Number(m[1]) * 60 + Number(m[2]), line: m[3].trim() });
  }
  return out.length ? out : null;
}

async function lrclib(params: Record<string, string>): Promise<LrcRow[]> {
  const url = new URL("https://lrclib.net/api/search");
  url.search = new URLSearchParams(params).toString();
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
    headers: { "User-Agent": "sudo-me-hub/1.0" },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? (data as LrcRow[]) : [];
}

export async function findLyrics(song: string, artist: string, durationSec: number | null): Promise<Lyrics | null> {
  const key = `${song}|${artist}`.toLowerCase();
  if (lyricsCache.has(key)) return lyricsCache.get(key)!;

  let rows = await lrclib({ track_name: song, artist_name: artist }).catch(() => []);
  if (!rows.length) rows = await lrclib({ q: `${artist} ${song}` }).catch(() => []);
  if (!rows.length) rows = await lrclib({ track_name: song }).catch(() => []);

  const usable = rows.filter((r) => !r.instrumental && (r.syncedLyrics || r.plainLyrics));
  // Prefer the one whose length is closest to the song playing, then ones with timed lyrics.
  const score = (r: LrcRow) =>
    (durationSec && r.duration ? Math.abs(r.duration - durationSec) : 30) + (r.syncedLyrics ? 0 : 5);
  const best = usable.sort((a, b) => score(a) - score(b))[0];
  // If we know the song's length and the best match is far off, it's probably a different song.
  const found =
    best && !(durationSec && best.duration && Math.abs(best.duration - durationSec) > 25)
      ? { synced: best.syncedLyrics ? parseLrc(best.syncedLyrics) : null, plain: best.plainLyrics?.trim() || null }
      : null;

  if (lyricsCache.size > 300) lyricsCache.clear();
  lyricsCache.set(key, found);
  return found;
}
