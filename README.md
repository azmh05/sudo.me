# My Personal Hub

Private, all-in-one manager for personal info, records and finances.
Runs on your own Windows, Mac or Linux laptop. No XAMPP or database program needed:
all data is kept in one file, `data/hub.db`. Currency: RM.

**Name:** change it in `src/lib/config.ts`.

**Stack:** Next.js 15 · TypeScript · Tailwind CSS 4 · Prisma · SQLite

---

## First-time setup (Windows)

### 1. Put the project in place
Unzip `my-personal-hub` somewhere simple, for example `C:\Projects\my-personal-hub`.
Open that folder in VS Code (File → Open Folder).

### 2. Create your `.env` file
In VS Code, copy `.env.example` and rename the copy to `.env`. Then fill in two secrets.
For each one, open the VS Code terminal (Terminal → New Terminal), run this and paste the
long result between the quotes:
```
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
1. **AUTH_SECRET** — signs your login.
2. **ENCRYPTION_KEY** — a different one; encrypts document numbers and uploads.
   Write it down somewhere safe (see "Records" below).

### 3. Install and create the database
In the VS Code terminal:
```
npm install
npx prisma generate
npx prisma migrate deploy
```
The last command creates `data/hub.db` with all its tables. Nothing else to install.

### 4. Run it
```
npm run dev
```
Open **http://localhost:3000**. The first visit asks you to create your
name and password — that becomes the only account.

---

## First-time setup (Linux)

Works on Ubuntu, Mint, Debian, Fedora, Arch/CachyOS and similar. Run the commands in a
terminal.

1. **Install Node.js 20.9 or newer and git:**
   - Ubuntu / Mint / Debian: `sudo apt install nodejs npm git`
     (if `node -v` shows below 20.9, install Node from nodejs.org instead)
   - Fedora: `sudo dnf install nodejs git`
   - Arch / CachyOS / Manjaro: `sudo pacman -S nodejs npm git`
2. **Get the project:** `git clone https://github.com/azmh05/sudo.me.git && cd sudo.me`
3. **`.env`:** `cp .env.example .env`, then fill in `AUTH_SECRET` and `ENCRYPTION_KEY`
   as in Windows step 2.
4. **Install and create the database:**
   ```
   npm install
   npx prisma generate
   npx prisma migrate deploy
   ```
5. **Run it:** `npm run dev`, then open http://localhost:3000.
6. **Auto-start** (instead of Windows Step 7 B): stop `npm run dev` (Ctrl + C), then run once:
   ```
   scripts/linux/setup-autostart.sh
   ```
   It makes a `sudo-me` service that starts the Hub when the laptop turns on.
   Phone access (Tailscale), the app install and notifications work the same as on Windows
   (Step 7 C–E); in C, run `sudo tailscale serve --bg 3000`.

| Script (in `scripts/linux`) | Use it when |
|---|---|
| `update-hub.sh` | After `git pull` or copying in an update (installs, updates the database, rebuilds, restarts) |
| `stop-hub.sh` | You want to stop the Hub, e.g. before using `npm run dev` |
| `start-hub.sh` | Start the Hub by hand without the service |

Check it's running: `systemctl --user status sudo-me`. Logs are in the `logs` folder.

**Moving to another laptop (Windows, Mac or Linux):** copy the `backups` folder and `.env`
(keep the same `ENCRYPTION_KEY`), set up the new laptop as above, then restore the newest
backup in the Hub (Settings → Export & backups).

---

## First-time setup (Mac)

Works on macOS 13 (Ventura) or newer, Apple silicon or Intel. Run the commands in **Terminal**
(Applications → Utilities → Terminal).

1. **Install Node.js 20.9 or newer:** download the macOS installer from **nodejs.org** (LTS) and
   open it. Check with `node -v`. Git comes with the Apple command line tools: the first time
   you type `git`, macOS offers to install them. Click **Install**.
2. **Get the project:** `git clone https://github.com/azmh05/sudo.me.git && cd sudo.me`
3. **`.env`:** `cp .env.example .env`, then `open -e .env` and fill in `AUTH_SECRET` and
   `ENCRYPTION_KEY` as in Windows step 2.
4. **Install and create the database:**
   ```
   npm install
   npx prisma generate
   npx prisma migrate deploy
   ```
5. **Run it:** `npm run dev`, then open http://localhost:3000.
6. **Auto-start** (instead of Windows Step 7 B): stop `npm run dev` (Ctrl + C), then run once:
   ```
   scripts/mac/setup-autostart.sh
   ```
   It makes a launch agent that starts the Hub every time you log in to the Mac (no
   administrator password needed).
   Phone access (Tailscale), the app install and notifications work the same as on Windows
   (Step 7 C–E). In C, install Tailscale from tailscale.com/download, then run
   `tailscale serve --bg 3000` (if `tailscale` isn't found, use
   `/Applications/Tailscale.app/Contents/MacOS/Tailscale serve --bg 3000`).

| Script (in `scripts/mac`) | Use it when |
|---|---|
| `update-hub.sh` | After `git pull` or copying in an update (installs, updates the database, rebuilds, restarts) |
| `stop-hub.sh` | You want to stop the Hub, e.g. before using `npm run dev` (it starts again at your next login) |
| `start-hub.sh` | Start the Hub by hand without the agent |

Check it's running: `launchctl print gui/$(id -u)/me.sudo.hub | grep state`. Logs are in the `logs` folder.

**A Mac that's asleep can't answer your phone.** To keep it reachable, plug it in and turn on
System Settings → Battery → Options → **Prevent automatic sleeping on power adapter when the
display is off** (desktop Macs: System Settings → Energy).

---

## Moving from XAMPP (one time, if you used the MySQL version)

**Langkah dalam Bahasa Melayu: [PINDAH-DARI-XAMPP.md](PINDAH-DARI-XAMPP.md)**

**It happens by itself.** Make sure XAMPP's MySQL is running (as it normally is), get the
update, and run `scripts\windows\update-hub.cmd` (Linux: `scripts/linux/update-hub.sh`).
It sees the old `DATABASE_URL` in `.env` and:

1. saves a backup of your XAMPP data first (it shows under **Settings → Export & backups**),
2. copies everything into `data/hub.db` and checks every table arrived,
3. turns off the `DATABASE_URL` line in `.env`, so it never runs twice.

Then sign in with **your usual password**. Uploaded files stay where they are. XAMPP keeps its
copy: once everything looks right, you can stop and uninstall XAMPP.

If it says it **can't reach XAMPP's MySQL**: open XAMPP Control Panel → **Start** next to
MySQL → run the update again. Nothing is changed until the move works. You can also run the
move by itself with `npm run move-from-xampp`.

**By hand instead** (only if the above didn't work): on the old version, **Back up now** →
update → create a throwaway account → **Settings → Export & backups** → restore the backup
marked **Manual** → type RESTORE → sign in with your old password.

---

## Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | Run while developing (auto-reloads on changes) |
| `npm run db:studio` | Browse your database in the browser |
| `npm run reset-password -- "NewPassword123"` | Reset your password if forgotten |

Auto-start (no terminal needed) and phone access are set up in Step 6.

## Installing an update (each new step)

1. Stop the server: click the terminal running it and press **Ctrl + C**.
2. Unzip the update and copy everything inside its `my-personal-hub` folder
   into your project folder. Choose **Replace** when Windows asks.
   (Your `.env`, database and `node_modules` aren't touched.)
3. In the VS Code terminal, update the database:
   ```
   npm install
   npx prisma migrate deploy
   ```
4. Start again with `npm run dev`. (With auto-start set up, just run `update-hub.cmd`:
   it does steps 1, 3 and 4 for you.)

## Daily use: auto-start, phone access & notifications (Step 7)

### A. (No longer needed: there's no MySQL to start)

### B. Start everything automatically at sign-in
1. Stop `npm run dev` if it's running (Ctrl + C), then run `npm run build` once.
2. In `scripts\windows`, double-click **setup-autostart.cmd** → click **Yes** to allow admin.
3. It creates a "sudo.me" startup task, removes the old Startup-folder shortcut,
   and starts the Hub. Done.

From now on: turn on the laptop → sign in → wait ~30 seconds → open sudo.me.

| Script (in `scripts\windows`) | Use it when |
|---|---|
| `update-hub.cmd` | After copying in an update (installs, updates the database, rebuilds, restarts) |
| `stop-hub.cmd` | You want to stop the Hub, e.g. before using `npm run dev` |
| `autostart.ps1` | Start the Hub by hand (right-click → Run with PowerShell) |

Logs are in the `logs` folder if something goes wrong.

### C. Phone access with Tailscale (private, free)
1. Install **Tailscale** on the laptop (tailscale.com/download) and sign in.
2. Install the **Tailscale** app on your phone and sign in with the **same account**.
3. In the Tailscale admin console (login.tailscale.com) → **DNS**: make sure **MagicDNS** is on,
   then click **Enable HTTPS**.
4. On the laptop, open **Command Prompt** and run:
   ```
   tailscale serve --bg 3000
   ```
   It prints your private address, like `https://your-laptop.tail1234.ts.net`.
   This setting survives restarts.
5. On your phone (Tailscale switched on), open that address and sign in.

Only your own devices signed in to your Tailscale account can open that address.
The Hub itself only listens on the laptop (127.0.0.1), so nobody on the same Wi-Fi can reach it.

### D. Install as an app
- **Laptop (Chrome/Edge):** open the Hub → install icon at the right of the address bar → **Install**.
- **Android (Chrome):** ⋮ menu → **Add to Home screen** / **Install app**.
- **iPhone (Safari):** Share → **Add to Home Screen**. (Needed for notifications on iPhone.)

### E. Notifications
Open **Settings → Notifications** on each device (on iPhone, from the Home Screen icon) →
**Turn on notifications** → **Send a test**. Choose what you want to be notified about on the same page.
Notifications are sent by the laptop, so they only go out while it's on and awake.

## Look & layout

- **Left menu:** grouped (Home · Money · Life · Me), with **+ New** to add anything and
  **Search** at the top. The « button at the bottom shrinks it to icons; » brings it back.
- **Search:** press **Ctrl + K** anywhere to jump to a page or find a bill, goal, task,
  record, event or appointment by name.
- **Today panel (right):** this month's calendar, today's tasks and what's coming up.
  Shows on wide windows; **Hide ›** tucks it away and the **Today** tab brings it back.
- Light and dark mode: the moon/sun button next to your name.
- Fonts (Crimson Text and DM Sans) are bundled in `src/app/fonts`, so nothing loads from the internet.

## Music

The **Music** page (menu: Me) plays songs from YouTube inside the Hub.

- **Search** a song, click it to play. Tap the **heart** to keep it in **Favourites**.
- While you type, the search box suggests your **recent searches**, your **saved songs**, and
  **YouTube's suggested words**. These don't use your daily search limit; only pressing Search does.
- **Playlists:** make your own (use the add-to-playlist button next to a song), or
  **paste a YouTube Music playlist link** (Share → Copy link). Linked playlists play straight from YouTube.
- The **player bar** at the bottom keeps playing while you use other pages. The camera
  button shows the video; ✕ stops the music. A full page reload (F5) stops the music.
- No YouTube Premium needed. Brave Shields blocks the ads.
- Some songs don't allow playing outside YouTube. Search hides most of them; if one
  still can't play, the Hub skips to the next song.

### Music: YouTube API key

Search needs a free key from Google (about 100 searches a day; playing songs doesn't use it).

1. Open https://console.cloud.google.com and sign in with your Google account.
2. At the top, click the project menu → **New project** → name it `sudo-me` → **Create**.
   Make sure the new project is selected.
3. Open https://console.cloud.google.com/apis/library/youtube.googleapis.com and click **Enable**.
4. Go to **APIs & Services → Credentials → + Create credentials → API key**. Copy the key.
5. (Recommended) Click the key → **API restrictions → Restrict key → YouTube Data API v3** → **Save**.
6. Open `.env` in VS Code and add a line (use your own key):
   `YOUTUBE_API_KEY="AIza..."`
7. Run `scripts\windows\update-hub.cmd` (Linux: `scripts/linux/update-hub.sh`).

No credit card is needed. Keep the key private, like the other values in `.env`.

### Stocks: Finnhub API key

The **Stocks** page shows US stock prices, analyst ratings (buy / hold / sell), earnings and
company news. Prices and ratings come from [Finnhub](https://finnhub.io)'s free plan, which needs a
free key. Market news also comes from Bing News, which needs no key, so the page shows news even
before you add one.

1. Sign up for free at <https://finnhub.io/register> (no card needed).
2. On the dashboard, copy your **API key**.
3. Open `.env` and add (or fill in) this line:

   ```
   FINNHUB_API_KEY="paste-your-key-here"
   ```

4. Run the update script (`update-hub`) or restart the hub.

Good to know:

- **US stocks only.** Finnhub's free plan has no Bursa Malaysia or other markets.
- The free plan allows 60 requests a minute. The hub keeps answers for a while (prices 1 minute,
  ratings 6 hours, company details 1 day), and the watchlist holds up to 20 stocks, so you
  won't reach the limit in normal use.
- The S&P 500, Nasdaq 100 and Dow Jones cards show the funds that follow them (SPY, QQQ, DIA),
  because the indexes themselves aren't on the free plan. There's no price chart for the same reason.
- For information only, not advice to buy or sell.

## Backups

- A backup is made **automatically once a day** (newest 14 kept) in the `backups`
  folder. Make one any time in **Settings → Export & backups → Back up now**.
- Each backup = `data.json` (whole database) + `files/` (encrypted uploads).
- **Copy the `backups` folder to a USB drive or Google Drive regularly.**
- To restore: Settings → Export & backups → restore icon → type RESTORE.
  A safety backup of your current data is made first.
- To restore on a new laptop: set up the project, use the same `.env`
  (especially `ENCRYPTION_KEY`), copy the backup folder into `backups`, sign in,
  then restore it.

## Records: encryption key & backups

Document numbers and uploaded files (Records) are encrypted with `ENCRYPTION_KEY`
from `.env`. Uploaded files are saved in the `storage/records` folder.

- **Write the key down somewhere safe.** If it's lost or changed, saved numbers
  and files can't be opened again.
- A complete backup = the `data` folder (`hub.db`) **+** the `storage` folder **+** your `.env`.
  (The Hub's own backups in `backups` already hold the data and the files.)

## Troubleshooting

- **`The table ... does not exist`** — the database wasn't created yet. Run
  `npx prisma migrate deploy`.
- **`database is locked`** — another copy of the Hub (or `npm run db:studio`) is
  writing at the same moment. Close the extra one and try again.
- **`AUTH_SECRET is missing`** — `.env` wasn't created, or the secret is shorter
  than 32 characters.
- **Port 3000 already in use** — close the other terminal running `npm run dev`.

## Security notes

- Passwords are hashed with bcrypt; they're never stored as plain text.
- 5 wrong passwords lock the login for 15 minutes.
- Sessions last 12 hours, then you unlock again.
- Never share or upload your `.env` file — it holds your database password
  and session secret.
