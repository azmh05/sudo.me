// A game's in-game save folder, kept on the hub so it survives a cleared browser and follows the owner to other devices.
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_SAVE_BYTES, parseSavePack, toSavePack } from "@/lib/games";

export const dynamic = "force-dynamic";

async function gameId(params: Promise<{ id: string }>) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return null;
  return (await db.game.findUnique({ where: { id }, select: { id: true } }))?.id ?? null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new Response("Not signed in", { status: 401 });
  const id = await gameId(params);
  if (!id) return new Response("Not found", { status: 404 });
  const save = await db.gameSave.findUnique({ where: { gameId: id } });
  return new Response(save ? new Uint8Array(save.data) : JSON.stringify({ files: {} }), {
    headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) return new Response("Not signed in", { status: 401 });
  const id = await gameId(params);
  if (!id) return new Response("Not found", { status: 404 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX_SAVE_BYTES * 2) return Response.json({ error: "Save is too big." }, { status: 413 });
  const pack = parseSavePack(await req.json().catch(() => null));
  if (!pack) return Response.json({ error: "That save isn't valid." }, { status: 400 });
  const data = Buffer.from(JSON.stringify(toSavePack(pack)));
  await db.gameSave.upsert({ where: { gameId: id }, create: { gameId: id, data }, update: { data } });
  return Response.json({ ok: true });
}
