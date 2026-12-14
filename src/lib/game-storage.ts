// Game files in <project>/storage/games: plain files (games aren't personal data), outside storage/records so
// backups never copy them. Uploads arrive in chunks into storage/games/tmp/ and move into place when complete.
import crypto from "node:crypto";
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { GAME_NAME, MAX_GAME_BYTES, UPLOAD_ID, detectGameType, nextOffset } from "./games";

const GAMES_DIR = path.join(process.cwd(), "storage", "games");
const TMP_DIR = path.join(GAMES_DIR, "tmp");
const STALE_MS = 24 * 3600 * 1000;

type Upload = { name: string; size: number };
const part = (id: string) => path.join(TMP_DIR, `${id}.part`);
const meta = (id: string) => path.join(TMP_DIR, `${id}.json`);

export function gamePath(storageName: string) {
  if (!GAME_NAME.test(storageName)) throw new Error("Invalid game file name.");
  return path.join(GAMES_DIR, storageName);
}

// Unfinished uploads older than a day (a closed tab, a lost connection) are removed.
export async function sweepStale(now = Date.now()) {
  const names = await readdir(TMP_DIR).catch(() => [] as string[]);
  for (const n of names) {
    const p = path.join(TMP_DIR, n);
    const s = await stat(p).catch(() => null);
    if (s && now - s.mtimeMs > STALE_MS) await rm(p, { force: true });
  }
}

export async function startUpload(name: string, size: number): Promise<string> {
  if (!Number.isInteger(size) || size <= 0 || size > MAX_GAME_BYTES) throw new Error("That file is too big for a PSP game.");
  await mkdir(TMP_DIR, { recursive: true });
  await sweepStale();
  const id = crypto.randomUUID().replace(/-/g, "");
  await writeFile(meta(id), JSON.stringify({ name, size } satisfies Upload));
  await writeFile(part(id), new Uint8Array(0));
  return id;
}

async function readUpload(id: string): Promise<Upload> {
  if (!UPLOAD_ID.test(id)) throw new Error("Unknown upload.");
  try {
    return JSON.parse(await readFile(meta(id), "utf8")) as Upload;
  } catch {
    throw new Error("This upload has expired. Start it again.");
  }
}

// Appends one chunk if it continues exactly where the file ends; returns how many bytes are now received.
export async function appendChunk(id: string, offset: number, data: Uint8Array): Promise<number> {
  const up = await readUpload(id);
  const have = (await stat(part(id))).size;
  // the piece we already have, sent again because its reply was lost: accept it without writing twice
  if (data.length > 0 && offset + data.length === have) return have;
  const next = nextOffset(have, offset, data.length, up.size);
  if (next === null) throw new Error(`Expected the piece starting at byte ${have}.`);
  const f = await open(part(id), "a");
  try {
    await f.write(data);
  } finally {
    await f.close();
  }
  return next;
}

// Checks the finished file is complete and really a PSP game, then moves it into place.
export async function finishUpload(id: string): Promise<{ storageName: string; name: string; size: number }> {
  const up = await readUpload(id);
  const fail = async (msg: string) => {
    await cancelUpload(id);
    throw new Error(msg);
  };
  const have = (await stat(part(id))).size;
  if (have !== up.size) throw new Error(`The upload is incomplete (${have} of ${up.size} bytes).`);
  const f = await open(part(id), "r");
  const head = new Uint8Array(0x8010);
  try {
    await f.read(head, 0, head.length, 0);
  } finally {
    await f.close();
  }
  if (!detectGameType(head)) return fail("That isn't a PSP game file (.iso or .cso).");
  const storageName = `${id}.bin`;
  await rename(part(id), gamePath(storageName));
  await rm(meta(id), { force: true });
  return { storageName, name: up.name, size: up.size };
}

export async function cancelUpload(id: string) {
  if (!UPLOAD_ID.test(id)) return;
  await rm(part(id), { force: true });
  await rm(meta(id), { force: true });
}

export async function removeGameFile(storageName: string) {
  if (!GAME_NAME.test(storageName)) return;
  await rm(gamePath(storageName), { force: true });
}
