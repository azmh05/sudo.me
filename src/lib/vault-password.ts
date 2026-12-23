// Password maker and strength check for the Vault. Runs in the browser and on the server,
// and never sends anything out.

export type Strength = 1 | 2 | 3 | 4;
export const STRENGTH_LABEL: Record<Strength, string> = { 1: "Weak", 2: "Okay", 3: "Strong", 4: "Very strong" };

// Pieces found in the most common leaked passwords, including Malaysian favourites.
const COMMON = /pass(word)?|qwerty|asdf|zxcv|admin|welcome|letmein|iloveyou|abc|123|654321|111|000|sayang|malaysia|rahsia/gi;

/** A rough guess of how hard a password is to break: length × kinds of characters, less for common pieces. */
export function strength(pw: string): Strength {
  // A common piece or a repeated character (aaaa) counts as one character.
  const squeezed = pw.replace(COMMON, "a").replace(/(.)\1+/g, "$1");
  let kinds = 0;
  if (/[a-z]/.test(pw)) kinds += 26;
  if (/[A-Z]/.test(pw)) kinds += 26;
  if (/\d/.test(pw)) kinds += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) kinds += 20;
  const bits = squeezed.length * Math.log2(kinds || 1);
  return bits < 45 ? 1 : bits < 65 ? 2 : bits < 90 ? 3 : 4;
}

/** Only fields named like a password are rated. A 6-digit PIN is short on purpose. */
export const isPasswordField = (f: { label: string; secret: boolean }) => f.secret && /pass(word|code|phrase)?\b|kata ?laluan/i.test(f.label);

const LETTERS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"; // no l, o, I, O: easy to misread
const NUMBERS = "23456789";
const SYMBOLS = "!@#$%&*?-";

// A random whole number below max, with every number equally likely.
function randomBelow(max: number) {
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

export type MakeOptions = { length: number; numbers: boolean; symbols: boolean };
export const MIN_LENGTH = 8;
export const MAX_LENGTH = 40;

export function makePassword({ length, numbers, symbols }: MakeOptions): string {
  const n = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.floor(length)));
  const all = LETTERS + (numbers ? NUMBERS : "") + (symbols ? SYMBOLS : "");
  for (;;) {
    const pw = Array.from({ length: n }, () => all[randomBelow(all.length)]).join("");
    // Try again until every chosen kind is really in there (websites often insist on it).
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw) && (!numbers || /\d/.test(pw)) && (!symbols || /[^a-zA-Z0-9]/.test(pw))) return pw;
  }
}
