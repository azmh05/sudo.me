// The full-screen emulator page. A plain HTML document, not React: EmulatorJS can't run inside React, and its PSP core
// needs SharedArrayBuffer, so this page alone is sent with COOP/COEP (see next.config.ts).
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// The 4.2.3 release's PSP core draws game text as blocks (seen in Manhunt 2); nightly draws it right, and its core
// won't run on 4.2.3. The save hooks below rely on the saveDatabaseLoaded and saveSaveFiles events.
// shortcut: nightly is rebuilt over time, so it isn't pinned; pin the first release after 4.2.3 (4.3.0 or later) once it ships.
const EJS = "https://cdn.emulatorjs.org/nightly/data/";
const html = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentUser())) redirect("/login");
  const id = Number((await params).id);
  const game = Number.isInteger(id) && id > 0 ? await db.game.findUnique({ where: { id } }) : null;
  if (!game) return new Response("Not found", { status: 404 });

  const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${html(game.title)} · Games</title>
<style>
  html,body{margin:0;height:100%;background:#000;color:#fff;font:14px system-ui,sans-serif}
  #bar{position:fixed;top:0;left:0;right:0;z-index:10;display:flex;gap:12px;align-items:center;padding:8px 12px;background:rgba(0,0,0,.6)}
  #bar a{color:#fff;text-decoration:none}#bar a:focus-visible{outline:2px solid #fff;outline-offset:2px}
  #save{margin-left:auto;opacity:.8}#stage{position:fixed;inset:40px 0 0 0}
</style>
</head>
<body>
<div id="bar"><a href="/games">← Back to hub</a><span>${html(game.title)}</span><span id="save" role="status" aria-live="polite"></span></div>
<div id="stage"><div id="game"></div></div><!-- the emulator makes #game 100% tall, so the stage sets the space -->
<script>
  const SAVE_URL = "/api/games/${game.id}/save";
  const DIR = "/data/saves";
  const status = (t) => { document.getElementById("save").textContent = t; };
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  function walk(FS, dir, base, out) {
    for (const n of FS.readdir(dir)) {
      if (n === "." || n === "..") continue;
      const p = dir + "/" + n, rel = base ? base + "/" + n : n;
      if (FS.isDir(FS.stat(p).mode)) walk(FS, p, rel, out); else out[rel] = b64(FS.readFile(p));
    }
    return out;
  }
  let FSref = null, last = null;
  async function restore(FS) {
    FSref = FS;
    try {
      if (Object.keys(walk(FS, DIR, "", {})).length) { last = JSON.stringify({ files: walk(FS, DIR, "", {}) }); return; } // this browser already has a save: keep it
      const pack = await (await fetch(SAVE_URL)).json();
      for (const [rel, data] of Object.entries(pack.files || {})) {
        const parts = rel.split("/"); let d = DIR;
        for (const p of parts.slice(0, -1)) { d += "/" + p; if (!FS.analyzePath(d).exists) FS.mkdir(d); }
        FS.writeFile(DIR + "/" + rel, unb64(data));
      }
      last = JSON.stringify({ files: walk(FS, DIR, "", {}) });
      if (Object.keys(pack.files || {}).length) status("Save restored from the hub");
    } catch (e) { status("Couldn't load your save from the hub"); }
  }
  async function upload() {
    if (!FSref) return;
    const body = JSON.stringify({ files: walk(FSref, DIR, "", {}) });
    if (body === last || body === '{"files":{}}') return;
    try {
      const r = await fetch(SAVE_URL, { method: "PUT", headers: { "Content-Type": "application/json" }, body });
      if (!r.ok) throw new Error(String(r.status));
      last = body; status("Saved to the hub " + new Date().toLocaleTimeString());
    } catch (e) { status("Couldn't save to the hub (kept in this browser)"); }
  }
  window.EJS_ready = () => {
    window.EJS_emulator.on("saveDatabaseLoaded", restore);
    window.EJS_emulator.on("saveSaveFiles", upload);
  };
  EJS_player = "#game";
  EJS_core = "psp";
  EJS_gameName = "hub-game-${game.id}";
  EJS_gameUrl = "/api/games/${game.id}/game.bin";
  EJS_pathtodata = "${EJS}";
  EJS_threads = true;
</script>
<script src="${EJS}loader.js"></script>
</body>
</html>`;
  return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
