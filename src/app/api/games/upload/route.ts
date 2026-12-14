// Uploads a PSP game in pieces (each under the 10 MB request limit): ?step=start, then chunk (in order), then finish.
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { appendChunk, cancelUpload, finishUpload, removeGameFile, startUpload } from "@/lib/game-storage";
import { CHUNK_BYTES, GAME_EXTENSIONS, cleanTitle } from "@/lib/games";

export const dynamic = "force-dynamic";

const bad = (msg: string, status = 400) => Response.json({ error: msg }, { status });

export async function POST(req: Request) {
  if (!(await getCurrentUser())) return new Response("Not signed in", { status: 401 });
  const url = new URL(req.url);
  const step = url.searchParams.get("step");
  try {
    if (step === "chunk") {
      if (Number(req.headers.get("content-length") ?? 0) > CHUNK_BYTES) return bad("That piece is too big.", 413);
      const data = new Uint8Array(await req.arrayBuffer());
      const received = await appendChunk(url.searchParams.get("id") ?? "", Number(url.searchParams.get("offset")), data);
      return Response.json({ received });
    }
    const body = (await req.json().catch(() => null)) as { name?: unknown; size?: unknown; id?: unknown } | null;
    if (!body) return bad("Missing details.");
    if (step === "start") {
      const name = String(body.name ?? "").slice(0, 255);
      if (!GAME_EXTENSIONS.some((e) => name.toLowerCase().endsWith(e))) return bad("Choose a PSP game file (.iso or .cso).");
      // same file name and size: almost surely the same game, and a second copy wastes a gigabyte or more
      const size = Number(body.size);
      if (Number.isInteger(size) && (await db.game.findFirst({ where: { originalName: name, sizeBytes: BigInt(size) } })))
        return bad("You've already added this game.");
      return Response.json({ id: await startUpload(name, Number(body.size)) });
    }
    if (step === "finish") {
      const done = await finishUpload(String(body.id ?? ""));
      const game = await db.game
        .create({ data: { title: cleanTitle(done.name), originalName: done.name, storageName: done.storageName, sizeBytes: BigInt(done.size) } })
        .catch(async (e) => {
          await removeGameFile(done.storageName); // the file is already in place: don't leave it with no row
          throw e;
        });
      return Response.json({ game: { id: game.id, title: game.title } });
    }
    if (step === "cancel") {
      await cancelUpload(String(body.id ?? ""));
      return Response.json({ ok: true });
    }
    return bad("Unknown step.");
  } catch (e) {
    return bad(e instanceof Error ? e.message : "The upload failed.");
  }
}
