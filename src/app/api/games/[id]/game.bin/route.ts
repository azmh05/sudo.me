// Streams a game file to the logged-in owner for the emulator (which sends a HEAD request first).
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { gamePath } from "@/lib/game-storage";

export const dynamic = "force-dynamic";

async function find(params: Promise<{ id: string }>) {
  if (!(await getCurrentUser())) return { error: new Response("Not signed in", { status: 401 }) };
  const id = Number((await params).id);
  const game = Number.isInteger(id) && id > 0 ? await db.game.findUnique({ where: { id } }) : null;
  const file = game ? gamePath(game.storageName) : null;
  const size = file ? (await stat(file).catch(() => null))?.size : undefined;
  if (!file || size === undefined) return { error: new Response("Not found", { status: 404 }) };
  return { file, size };
}

const headers = (size: number) => ({
  "Content-Type": "application/octet-stream",
  "Content-Length": String(size),
  "Cache-Control": "private, no-store",
});

export async function HEAD(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await find(params);
  return r.error ?? new Response(null, { headers: headers(r.size) });
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const r = await find(params);
  if (r.error) return r.error;
  return new Response(Readable.toWeb(createReadStream(r.file)) as ReadableStream, { headers: headers(r.size) });
}
