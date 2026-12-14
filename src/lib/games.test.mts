// Run: npm test. The Games page's checks: which files count as PSP games, upload order, and save packs.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CHUNK_BYTES,
  MAX_SAVE_BYTES,
  cleanTitle,
  detectGameType,
  formatBytes,
  mergeSaves,
  nextOffset,
  parseSavePack,
  toSavePack,
} from "./games.ts";

function isoHead() {
  const b = new Uint8Array(0x8010);
  b.set(Buffer.from("CD001", "latin1"), 0x8001);
  return b;
}

test("detectGameType: PSP ISO and CSO only", () => {
  assert.equal(detectGameType(isoHead()), "iso");
  assert.equal(detectGameType(new Uint8Array([...Buffer.from("CISO", "latin1"), 0, 0, 0, 0])), "cso");
  const pdf = new Uint8Array(0x8010);
  pdf.set(Buffer.from("%PDF-1.7", "latin1"), 0);
  assert.equal(detectGameType(pdf), null);
  assert.equal(detectGameType(isoHead().subarray(0, 0x8003)), null); // too short to hold the ISO mark
  assert.equal(detectGameType(new Uint8Array(0)), null);
});

test("cleanTitle: file name without extension, never empty, capped", () => {
  assert.equal(cleanTitle("Game (Europe).iso"), "Game (Europe)");
  assert.equal(cleanTitle("  My Game.CSO "), "My Game");
  assert.equal(cleanTitle(".iso"), "Untitled game");
  assert.equal(cleanTitle(""), "Untitled game");
  assert.equal(cleanTitle("x".repeat(300) + ".iso").length, 100);
});

test("nextOffset: chunks must arrive in order, within the size and the chunk limit", () => {
  assert.equal(nextOffset(0, 0, 10, 100), 10);
  assert.equal(nextOffset(10, 10, 90, 100), 100);
  assert.equal(nextOffset(10, 0, 10, 100), null); // resent chunk
  assert.equal(nextOffset(10, 20, 10, 100), null); // skipped a chunk
  assert.equal(nextOffset(90, 90, 20, 100), null); // past the declared size
  assert.equal(nextOffset(0, 0, 0, 100), null); // empty chunk
  assert.equal(nextOffset(0, 0, CHUNK_BYTES + 1, 1e10), null); // over the chunk limit
});

test("save packs round-trip and reject unsafe paths and oversize packs", () => {
  const files = new Map([
    ["PSP/SAVEDATA/ULES00756/DATA.BIN", { data: Buffer.from([1, 2, 3]), time: 1765700000000 }],
    ["PSP/SAVEDATA/ULES00756/ICON0.PNG", { data: Buffer.from("png"), time: 0 }],
  ]);
  const back = parseSavePack(JSON.parse(JSON.stringify(toSavePack(files))));
  assert.ok(back);
  assert.deepEqual([...back.entries()], [...files.entries()]);
  assert.deepEqual(parseSavePack({ files: {} }), new Map());
  assert.equal(parseSavePack({ files: { a: "eA==" } })?.get("a")?.time, 0, "a file without a time counts as oldest");
  for (const t of [-1, "5", Infinity, null]) {
    assert.equal(parseSavePack({ files: { a: "eA==" }, times: { a: t } }), null, `time ${String(t)} must be refused`);
  }

  const b64 = Buffer.from("x").toString("base64");
  for (const bad of ["../x", "/x", "a/../b", "a\\b", "", "a//b", "a/\0b", "./a"]) {
    assert.equal(parseSavePack({ files: { [bad]: b64 } }), null, `path ${JSON.stringify(bad)} must be refused`);
  }
  for (const bad of [null, 1, "x", [], { files: 1 }, { files: [] }, { files: { a: 5 } }]) {
    assert.equal(parseSavePack(bad), null);
  }
  const big = Buffer.alloc(MAX_SAVE_BYTES + 1).toString("base64");
  assert.equal(parseSavePack({ files: { a: big } }), null);
});

test("mergeSaves: newest copy of each file wins, so an old or late upload never rolls a save back", () => {
  const f = (text: string, time: number) => ({ data: Buffer.from(text), time });
  const hub = new Map([["a", f("hub a, newer", 200)], ["b", f("hub b, older", 100)], ["c", f("only on hub", 50)]]);
  const incoming = new Map([["a", f("device a, older", 150)], ["b", f("device b, newer", 300)], ["d", f("only on device", 10)]]);
  const merged = mergeSaves(hub, incoming);
  assert.equal(merged.get("a")?.data.toString(), "hub a, newer");
  assert.equal(merged.get("b")?.data.toString(), "device b, newer");
  assert.equal(merged.get("c")?.data.toString(), "only on hub");
  assert.equal(merged.get("d")?.data.toString(), "only on device");
  assert.equal(hub.get("b")?.data.toString(), "hub b, older", "inputs are not changed");
  // Same time: the upload wins (it's the same save, sent again).
  assert.equal(mergeSaves(new Map([["a", f("x", 5)]]), new Map([["a", f("y", 5)]])).get("a")?.data.toString(), "y");
});

test("formatBytes: readable sizes", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(1536), "1.5 KB");
  assert.equal(formatBytes(1305051136), "1.22 GB");
});
