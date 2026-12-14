// Games: the checks behind uploading PSP games and keeping their in-game saves. No database or file access here.

// Requests through the login proxy are capped at 10 MB (proxyClientMaxBodySize), so uploads and saves stay under it.
export const CHUNK_BYTES = 8 * 1024 * 1024;
export const MAX_GAME_BYTES = 4 * 1024 ** 3; // the biggest PSP discs are under 2 GB
export const MAX_SAVE_BYTES = 8 * 1024 * 1024;
export const GAME_NAME = /^[0-9a-f]{32}\.bin$/;
export const UPLOAD_ID = /^[0-9a-f]{32}$/;
export const GAME_EXTENSIONS = [".iso", ".cso"];

const ascii = (b: Uint8Array, at: number, text: string) =>
  b.length >= at + text.length && [...text].every((c, i) => b[at + i] === c.charCodeAt(0));

// The real file type from its first bytes: a PSP disc image (ISO 9660 mark at 0x8001) or a compressed one (CSO).
export function detectGameType(head: Uint8Array): "iso" | "cso" | null {
  if (ascii(head, 0, "CISO")) return "cso";
  if (ascii(head, 0x8001, "CD001")) return "iso";
  return null;
}

export function cleanTitle(fileName: string): string {
  const t = fileName.trim().replace(/\.[^.]*$/, "").trim().slice(0, 100);
  return t || "Untitled game";
}

// The upload's new size after this chunk, or null when the chunk is out of order, empty, too big or past the end.
export function nextOffset(current: number, offset: number, len: number, total: number): number | null {
  if (offset !== current || len <= 0 || len > CHUNK_BYTES || offset + len > total) return null;
  return offset + len;
}

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

function safePath(p: string): boolean {
  if (!p || p.startsWith("/") || p.includes("\\") || p.includes("\0")) return false;
  return p.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
}

// A save pack is { files: { "PSP/SAVEDATA/…/DATA.BIN": base64 } }: the emulator's save folder, relative paths only.
export function parseSavePack(raw: unknown): Map<string, Buffer> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const files = (raw as { files?: unknown }).files;
  if (!files || typeof files !== "object" || Array.isArray(files)) return null;
  const out = new Map<string, Buffer>();
  let total = 0;
  for (const [p, v] of Object.entries(files)) {
    if (!safePath(p) || typeof v !== "string" || !BASE64.test(v)) return null;
    total += Math.floor((v.length * 3) / 4); // checked before decoding, so a huge pack is never allocated
    if (total > MAX_SAVE_BYTES + 2) return null;
    const data = Buffer.from(v, "base64");
    out.set(p, data);
  }
  if ([...out.values()].reduce((n, b) => n + b.length, 0) > MAX_SAVE_BYTES) return null;
  return out;
}

export function toSavePack(files: Map<string, Buffer>): { files: Record<string, string> } {
  return { files: Object.fromEntries([...files].map(([p, b]) => [p, b.toString("base64")])) };
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}
