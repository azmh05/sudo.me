// One-time move of your data from XAMPP's MySQL into data/hub.db.
// Runs by itself from update-hub (or: npm run move-from-xampp). Safe to run again:
//  - does nothing if .env has no MySQL DATABASE_URL (already moved, or never used XAMPP)
//  - never overwrites: does nothing if data/hub.db already has an account
//  - first saves a normal Hub backup of the XAMPP data (Settings → Export & backups)
// Uploaded files stay where they are (storage/records): only the database moves.
import { cp, mkdir, readFile, writeFile, access } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.join(root, "package.json"));
const say = (m = "") => console.log(m);

const url = process.env.DATABASE_URL ?? "";
if (!url.startsWith("mysql://")) {
  say("Nothing to move from XAMPP.");
  process.exit(0);
}

// Same order as src/lib/backup.ts (parents before children).
const TABLES = [
  "user", "loginLog", "activityLog", "account", "category", "transaction",
  "bill", "billPayment", "maintenanceItem", "maintenanceLog", "goal", "goalContribution",
  "vehicle", "vehicleItem", "vehicleServiceLog", "personalRecord", "recordFile",
  "healthCheckup", "healthAppointment", "healthProfile", "task", "plannerEvent",
  "journalEntry", "profilePhoto", "profileInfo", "profileEntry",
  "pushSubscription", "appSetting", "notificationPrefs", "notificationSent",
  "musicTrack", "musicPlaylist", "musicPlaylistItem",
];

// Tables added after the move to SQLite: XAMPP never had them, so there is nothing to move.
const NEW_SINCE_SQLITE = ["stockWatch"];

const { PrismaClient: HubClient, Prisma } = require("@prisma/client");
const { PrismaClient: XamppClient } = require(path.join(root, "node_modules/.prisma/xampp-client"));
const hub = new HubClient();
const xampp = new XamppClient();

// Every table in the Hub must be on the list, or something would be left behind.
const lc = (s) => s[0].toLowerCase() + s.slice(1);
const missing = Prisma.dmmf.datamodel.models.map((m) => lc(m.name)).filter((t) => !TABLES.includes(t) && !NEW_SINCE_SQLITE.includes(t));
if (missing.length) {
  say(`Move stopped: these tables aren't on the move list: ${missing.join(", ")}`);
  process.exit(1);
}

async function done(code) {
  await hub.$disconnect();
  await xampp.$disconnect();
  process.exit(code);
}

// Turn off the DATABASE_URL line so the move never runs twice.
async function retireDatabaseUrl(note) {
  const envPath = path.join(root, ".env");
  const text = await readFile(envPath, "utf8");
  const today = new Date().toISOString().slice(0, 10);
  await writeFile(envPath, text.replace(/^DATABASE_URL=.*$/m, (line) => `# ${note} ${today}; XAMPP is no longer used.\n# ${line}`));
}

if ((await hub.user.count()) > 0) {
  say("data/hub.db already has your account, so nothing was moved from XAMPP.");
  say("(If that's wrong, see README: \"Moving from XAMPP\", the by-hand way.)");
  await done(0);
}

try {
  await xampp.$connect();
  await xampp.user.count();
} catch {
  say("");
  say("Can't reach XAMPP's MySQL, so your data hasn't been moved yet.");
  say("Open XAMPP Control Panel, click Start next to MySQL, then run the update again.");
  await done(1);
}

say("Reading your data from XAMPP...");
const tables = {};
for (const t of TABLES) tables[t] = await xampp[t].findMany();
const total = Object.values(tables).reduce((n, rows) => n + rows.length, 0);
if (!tables.user.length) {
  say("XAMPP has no account in it, so there's nothing to move.");
  await retireDatabaseUrl("Nothing to move from XAMPP");
  await done(0);
}

// Safety copy, in the Hub's normal backup format (it shows under Settings → Export & backups).
const p = (n) => String(n).padStart(2, "0");
const d = new Date();
const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
let name = stamp;
for (let i = 2; await access(path.join(root, "backups", name)).then(() => true, () => false); i++) name = `${stamp}-${i}`;
const dir = path.join(root, "backups", name);
await mkdir(dir, { recursive: true });
await writeFile(path.join(dir, "data.json"), JSON.stringify({ app: "sudo.me", version: 1, createdAt: d.toISOString(), tables }));
const storage = path.join(root, "storage", "records");
if (await access(storage).then(() => true, () => false)) await cp(storage, path.join(dir, "files"), { recursive: true });
say(`Safety backup saved: backups/${name}`);

say(`Moving ${total} rows...`);
await hub.$transaction(
  async (tx) => {
    for (const t of TABLES) if (tables[t].length) await tx[t].createMany({ data: tables[t] });
  },
  { timeout: 300_000, maxWait: 10_000 },
);

const wrong = [];
for (const t of TABLES) {
  const n = await hub[t].count();
  if (n !== tables[t].length) wrong.push(`${t}: ${tables[t].length} in XAMPP, ${n} now`);
}
if (wrong.length) {
  say("Move check failed, your XAMPP data is untouched:");
  for (const w of wrong) say(`  ${w}`);
  await done(1);
}

await retireDatabaseUrl("Moved to data/hub.db on");
say(`Done: all ${total} rows are in data/hub.db. Sign in with your usual password.`);
say("XAMPP still has its copy. Once everything looks right, you can uninstall XAMPP.");
await done(0);
