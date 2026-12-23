import { registerHooks } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

// The app imports "./x" without ".ts" (Next.js resolves it); let Node do the same here.
registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (spec.startsWith(".")) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
});

const { daysLeft, isExpired, isOld, readItem, wifiOf, wifiText } = await import("./vault-items.ts");
const { isPasswordField, makePassword, strength } = await import("./vault-password.ts");

const DAY = 86_400_000;

test("the oldest items (one username, one list of fields) still open", () => {
  const p = readItem({ name: "Bank", website: "", note: "n", username: "me", fields: [{ label: "PIN", value: "1234", secret: true }] });
  assert.equal(p.kind, "login");
  assert.equal(p.pinned, false);
  assert.equal(p.deletedAt, undefined);
  assert.deepEqual(p.accounts, [{ label: "", username: "me", fields: [{ label: "PIN", value: "1234", secret: true }] }]);
});

test("items with several accounts keep them all", () => {
  const accounts = [
    { label: "Personal", username: "a", fields: [{ label: "Password", value: "x", secret: true }] },
    { label: "Work", username: "b", fields: [] },
  ];
  assert.deepEqual(readItem({ name: "Google", website: "", note: "", accounts }).accounts, accounts);
});

test("deleted items stay 30 days", () => {
  const now = Date.now();
  const at = (days: number) => new Date(now - days * DAY).toISOString();
  assert.equal(isExpired({}, now), false);
  assert.equal(isExpired({ deletedAt: at(29.9) }, now), false);
  assert.equal(isExpired({ deletedAt: at(30.1) }, now), true);
  assert.equal(daysLeft(at(0), now), 30);
  assert.equal(daysLeft(at(29.9), now), 1);
  assert.equal(isOld(at(364), now), false);
  assert.equal(isOld(at(366), now), true);
});

test("Wi-Fi QR text escapes special characters", () => {
  assert.equal(wifiText("Rumah_5G", 'a;b:c,"d\\'), 'WIFI:T:WPA;S:Rumah_5G;P:a\\;b\\:c\\,\\"d\\\\;;');
  assert.equal(wifiText("Free", ""), "WIFI:T:nopass;S:Free;;");
  const fields = [{ label: "Network", value: "Rumah", secret: false }, { label: "Router PIN", value: "1", secret: true }, { label: "Password", value: "pw", secret: true }];
  assert.deepEqual(wifiOf({ accounts: [{ label: "", username: "", fields }] }), { ssid: "Rumah", password: "pw" });
});

test("password strength", () => {
  for (const pw of ["", "canva123", "password123", "aaaaaaaaaaaa", "Sayang123"]) assert.equal(strength(pw), 1, pw);
  assert.ok(strength("Tq7#mLw9!vRz2pXc") === 4);
  assert.ok(strength("correct horse battery staple") >= 3);
  assert.equal(isPasswordField({ label: "Password", secret: true }), true);
  assert.equal(isPasswordField({ label: "Kata laluan", secret: true }), true);
  assert.equal(isPasswordField({ label: "Passport number", secret: true }), false);
  assert.equal(isPasswordField({ label: "PIN", secret: true }), false);
});

test("made passwords have the right length and characters", () => {
  for (let i = 0; i < 200; i++) {
    const pw = makePassword({ length: 12, numbers: true, symbols: true });
    assert.equal(pw.length, 12);
    assert.match(pw, /[a-z]/);
    assert.match(pw, /[A-Z]/);
    assert.match(pw, /\d/);
    assert.match(pw, /[^a-zA-Z0-9]/);
    assert.match(makePassword({ length: 8, numbers: false, symbols: false }), /^[a-zA-Z]{8}$/);
  }
});
