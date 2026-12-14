# Games page (PSP) — design

Date: 2026-12-14. Approved by Ishak in conversation; Zakwan (the hub's owner) must OK it before the pull request to `main`.

## Intent
The hub's owner uploads PSP games they own and plays them in the browser from any of their devices through the hub.
A throwaway test (EmulatorJS 4.2.3, PPSSPP core) ran a 1.3 GB PSP ISO smoothly on a laptop.

## Goals
- "Games" in the sidebar (group "Me", after Music).
- Games page: list of uploaded games (title, size, date added), "Add game" (PSP `.iso` / `.cso`, upload with progress), delete.
- Play: full-screen emulator page with a "Back to hub" link.
- In-game saves are kept on the hub too, so they survive a cleared browser and follow the owner to another device.

## Non-goals
- Other consoles, save states (snapshots) on the server, multiple accounts (the hub has one owner), phones as a target.

## Anti-goals (would be a failure even if it works)
- A shared library of commercial games, or games reachable without the hub login.
- Game files in git, in backups (`src/lib/backup.ts` copies `storage/records/` only), or in the database.
- Breaking any existing page, upload, backup or test; weakening the site-wide security headers.

## Constraints found in the code
- One account only (`src/app/(auth)/setup/page.tsx`); every page calls `requireUser()`, every API route `getCurrentUser()`.
- Requests through the login proxy are capped at 10 MB (`proxyClientMaxBodySize`, Next 16.5) → uploads go in chunks.
- EmulatorJS can't run inside React, and its PSP core needs `SharedArrayBuffer` → the play page is a plain HTML document
  served by a route handler with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`
  on that page only. The CDN sends `Cross-Origin-Resource-Policy: cross-origin`, so it loads under that policy.
- EmulatorJS sends a HEAD request for the game before downloading it, and caches it in the browser by the last URL segment.
- In-game saves live in the emulator's `/data/saves` (browser IndexedDB); it fires `saveSaveFiles` about every 60 s,
  and `saveDatabaseLoaded` (with the file system) before the game starts.

## Approaches
1. **Emulator in the page, games stored on the hub (chosen).** Proven by the test; no install on any device.
2. Decompiled ports of specific games: rejected (redistributing someone else's game; months of work per game).
3. Native emulator app on each device: rejected; not "in the hub".

## Design
- **Data:** Prisma model `Game { id, title, originalName, storageName, sizeBytes, createdAt }` plus
  `GameSave { gameId (unique), data Bytes, updatedAt }`. New migration.
- **Storage:** `storage/games/<32 hex>.bin`, plain (games aren't personal data; encrypting GBs would slow play).
  Not under `storage/records`, so backups skip it. Only names matching `^[0-9a-f]{32}\.bin$` are ever opened.
- **Upload:** `POST /api/games/upload` in ≤ 8 MB chunks: `start` (name, size) → returns an upload id; `chunk` (id, offset,
  bytes) appends in order; `finish` checks the size and the file's magic bytes (ISO: `CD001` at 0x8001; CSO: `CISO` at 0),
  then creates the `Game` row. Max 4 GB. Unfinished uploads live in `storage/games/tmp/` and are removed after a day.
- **Serve:** `GET`/`HEAD /api/games/<id>/game.bin`: login required, streams the file with `Content-Length`,
  `Cache-Control: private, no-store`.
- **Play:** `GET /games/play/<id>` → route handler returning the HTML document (login required, COOP/COEP on this page only),
  with `EJS_gameName` set to the game id so saves never collide.
- **Saves:** on `saveDatabaseLoaded`, fetch `GET /api/games/<id>/save` and write its files into `/data/saves` (only if
  the folder is empty in this browser, so a newer local save is never overwritten); on `saveSaveFiles`, pack `/data/saves`
  (JSON of path → base64, ≤ 8 MB) and `PUT` it. Paths are checked server-side (relative, no `..`).
- **Page:** `src/app/(app)/games/page.tsx` + `src/components/games/GamesManager.tsx`, same look as Music/Records.
- **Delete:** removes the row, its save and the file.

## Left to the builder
Exact component layout and copy; chunk size within the limit; how stale uploads are swept (on each new upload is enough).
