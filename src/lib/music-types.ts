// Music: shared types and small helpers, safe in both server and browser code.

export type Track = { videoId: string; title: string; channel: string; durationSec: number | null };
export type PlaylistView = { id: number; name: string; ytListId: string | null; tracks: Track[] };

export const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const LIST_ID = /^[A-Za-z0-9_-]{10,64}$/;

// Gets the playlist id from a YouTube or YouTube Music link, e.g.
// https://music.youtube.com/playlist?list=PLxxxx  or  https://www.youtube.com/watch?v=...&list=PLxxxx
// A bare id (PLxxxx) also works.
export function parseListId(input: string): string | null {
  const text = input.trim();
  if (LIST_ID.test(text) && !text.includes("/")) return text;
  try {
    const url = new URL(text);
    if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(url.hostname)) return null;
    const id = url.searchParams.get("list");
    return id && LIST_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

// 225 -> "3:45", 3725 -> "1:02:05"
export function formatDuration(sec: number | null | undefined) {
  if (sec == null || !Number.isFinite(sec) || sec < 0) return "";
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export const thumbOf = (videoId: string) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;

// Tidies a YouTube video name into song + singer (a best guess):
//   "Lynda Moymoy - Gadis Bukan Perawan (Official Music Video)"  ->  song "Gadis Bukan Perawan", artist "Lynda Moymoy"
// If there's no "Singer - Song" pattern, the channel name is used as the singer.
const NOISE =
  /\s*[([](?:[^)\]]*\b(?:official|lyrics?|lirik|letra|audio|video|mv|m\/v|visuali[sz]er|hd|4k|hq|remaster(?:ed)?|clip)\b[^)\]]*)[)\]]/gi;
export function tidySong(title: string, channel: string): { song: string; artist: string } {
  let t = title.replace(NOISE, "").replace(/\s*\|.*$/, "").replace(/\s{2,}/g, " ").trim();
  let artist = channel.replace(/\s*(?:VEVO|- Topic|Official|Music|Records|Channel)\s*$/i, "").trim() || channel;
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (m) {
    artist = m[1].trim();
    t = m[2].trim();
  }
  t = t.replace(/^["“'](.+)["”']$/, "$1");
  return { song: t || title, artist };
}

/** An album, EP or single from YouTube Music (a YouTube playlist made by the artist's "Topic" channel). */
export type Album = { listId: string; title: string; artist: string; year: string | null; thumb: string | null };
