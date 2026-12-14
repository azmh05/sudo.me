// The full-screen emulator page. A plain HTML document, not React: EmulatorJS can't run inside React, and its PSP core
// needs SharedArrayBuffer, so this page alone is sent with COOP/COEP (see next.config.ts).
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// A frozen copy of EmulatorJS served by the hub (scripts/update-emulatorjs.sh; version in public/emulatorjs/SOURCE.txt):
// no emulator code runs from someone else's server. It's a nightly build, because the 4.2.3 release draws PSP game text
// as blocks. The save sync below relies on its saveDatabaseLoaded and saveSaveFiles events.
const EJS = "/emulatorjs/";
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
  const DIR = "/data/saves"; // one folder for every game in this browser, so files are synced one by one, never as a folder
  const status = (t) => { document.getElementById("save").textContent = t; };
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  // Every save file with its last-change time. Save states and the shader cache stay in the browser: they can be
  // rebuilt, and they're big enough to push a save past the hub's 8 MB limit.
  const SKIP = ["PPSSPP_STATE", "CACHE"];
  function walk(FS, dir, base, out) {
    for (const n of FS.readdir(dir)) {
      if (n === "." || n === ".." || SKIP.includes(n)) continue;
      const p = dir + "/" + n, rel = base ? base + "/" + n : n, st = FS.stat(p);
      if (FS.isDir(st.mode)) walk(FS, p, rel, out); else out[rel] = { d: b64(FS.readFile(p)), t: +st.mtime };
    }
    return out;
  }
  // Only this game's files go up: the ones its hub save holds, and any changed since this page opened. The folder is
  // shared by every game, so the rest belong to other games.
  // shortcut: a file deleted in-game stays on the hub, and a file saved while the hub was unreachable goes up only
  // once the game changes it again; track files per game if either matters.
  const opened = Date.now(), mine = new Set();
  const pack = (files) => {
    const out = { files: {}, times: {} };
    for (const [rel, f] of Object.entries(files)) {
      if (!mine.has(rel) && f.t < opened) continue;
      out.files[rel] = f.d; out.times[rel] = f.t;
    }
    return JSON.stringify(out);
  };

  // The hub's save is fetched before the emulator starts, so it's written before the game looks for its saves.
  let hub = null, FSref = null, last = null, queue = Promise.resolve();
  function restore(FS) {
    FSref = FS;
    if (!hub) { status("Couldn't load your save from the hub: saves stay in this browser for now"); return; }
    // EmulatorJS doesn't catch errors from this hook: one thrown here would stop the game from loading.
    try {
      const local = walk(FS, DIR, "", {});
      let n = 0;
      for (const [rel, data] of Object.entries(hub.files || {})) {
        mine.add(rel);
        const t = (hub.times || {})[rel] || 0;
        if (local[rel] && local[rel].t >= t) continue; // this browser's copy is as new or newer
        let d = DIR;
        for (const part of rel.split("/").slice(0, -1)) { d += "/" + part; if (!FS.analyzePath(d).exists) FS.mkdir(d); }
        FS.writeFile(DIR + "/" + rel, unb64(data));
        if (t && FS.utime) FS.utime(DIR + "/" + rel, t, t); // keep the hub's time, so it isn't mistaken for a newer change
        n++;
      }
      last = pack(walk(FS, DIR, "", {}));
      if (n) status("Save restored from the hub");
    } catch (e) {
      hub = null; // a half-restored folder must not be uploaded over the hub's copy
      status("Couldn't restore your save from the hub: saves stay in this browser for now");
    }
  }
  // One upload at a time; the hub also keeps the newest copy of each file, so a late upload can't roll a save back.
  function upload() {
    queue = queue.then(async () => {
      if (!FSref || !hub) return; // never upload when the hub's save couldn't be loaded: it could replace a newer one
      try { // everything inside, so one error can't break the queue for the rest of the session
        const body = pack(walk(FSref, DIR, "", {}));
        if (body === last || body === '{"files":{},"times":{}}') return;
        const r = await fetch(SAVE_URL, { method: "PUT", headers: { "Content-Type": "application/json" }, body });
        if (!r.ok) throw new Error(String(r.status));
        last = body; status("Saved to the hub " + new Date().toLocaleTimeString());
      } catch (e) { status("Couldn't save to the hub (kept in this browser)"); }
    });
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
  fetch(SAVE_URL)
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((p) => { hub = p; }, () => {})
    .finally(() => { const s = document.createElement("script"); s.src = "${EJS}loader.js"; document.body.append(s); });
</script>
</body>
</html>`;
  return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } });
}
