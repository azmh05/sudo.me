import { registerHooks } from "node:module";
import { readdirSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";

// The app imports "./x" without ".ts" (Next.js resolves it); let Node do the same here.
registerHooks({
  resolve(specifier, context, next) {
    return next(/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
  },
});
const { cleanLogo, findLogo, LOGO_FILES } = await import("./vault-logos.ts");
const { readItem } = await import("./vault-items.ts");

const id = (name: string, website = "", username = "") => findLogo({ name, website, username })?.id ?? null;

test("finds a logo by name", () => {
  for (const [name, want] of [
    ["Gmail", "gmail"], ["GMAIL kerja", "gmail"], ["Google Drive", "google-drive"], ["Google", "google"], ["Maybank2u", "maybank"], ["Maybank Visa", "maybank"],
    ["Touch 'n Go eWallet", "tng"], ["Touch n Go", "tng"], ["TNG", "tng"], ["ShopeePay", "shopeepay"], ["Shopee", "shopee"], ["CIMB Clicks", "cimb"],
    ["Disney+", "disney-plus"], ["McDonald's", "mcdonalds"], ["Boost eWallet", "boost"], ["X", "x"], ["iCloud", "icloud"], ["Samsung", "samsung"], ["Bank Islam", "bank-islam"],
  ])
    assert.equal(id(name), want, name);
});

test("a word that is also an everyday word has to be the whole name", () => {
  for (const name of ["Office line", "Boost juice voucher", "X-ray clinic", "Kelas Moral", "", "Some random shop"]) assert.equal(id(name), null, name);
});

test("finds a logo by website, and never by a look-alike address", () => {
  assert.equal(id("Kerja", "https://www.maybank2u.com.my/home"), "maybank");
  assert.equal(id("Kerja", "drive.google.com"), "google-drive");
  assert.equal(id("Kerja", "https://notgoogle.com"), null);
  assert.equal(id("Kerja", "https://google.com.evil.test"), null);
});

test("an item called Email uses its address", () => {
  assert.equal(id("Email kerja", "", "someone@gmail.com"), "gmail");
  assert.equal(id("Uni portal", "", "someone@gmail.com"), null);
});

test("the list and the pictures match", () => {
  const files = readdirSync(new URL("../../public/logos/", import.meta.url)).filter((f) => f.endsWith(".svg"));
  assert.deepEqual([...LOGO_FILES].sort(), files.sort());
});

test("only keeps a small picture or the letter as an item's own logo", () => {
  const png = "data:image/png;base64,iVBORw0KGgo=";
  assert.equal(cleanLogo(png), png);
  assert.equal(cleanLogo("letter"), "letter");
  for (const bad of ["https://example.com/a.png", "data:image/svg+xml;base64,AAAA", "data:text/html;base64,AAAA", png + '"onerror=', `data:image/png;base64,${"A".repeat(200_000)}`, 5, null]) assert.equal(cleanLogo(bad), undefined);
  assert.equal(readItem({ name: "a", logo: png }).logo, png);
  assert.equal("logo" in readItem({ name: "a" }), false);
});
