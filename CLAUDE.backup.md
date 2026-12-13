# sudo.me (My Personal Hub)

A private, single-owner web app for managing personal info, records, plans and money.
Runs only on the owner's Windows laptop (localhost). Currency is RM (Malaysian Ringgit).
The owner is a student; explain steps simply and give exact commands for Windows.

## Stack
- Next.js 15 (App Router, server actions, middleware, `instrumentation.ts`), React 19, TypeScript
- Tailwind CSS 4 (`@utility`, `@custom-variant dark`; design tokens in `src/app/globals.css`)
- Prisma 6 with MySQL/MariaDB 10.11 from XAMPP (database `personal_hub`)
- jose (JWT session), bcryptjs, lucide-react, exceljs (Excel export), web-push (notifications)
- Fonts bundled locally with `next/font/local`: Crimson Text (serif titles) and DM Sans (body), in `src/app/fonts`

## Run & update
- Dev: `npm run dev` (stop the background Hub first with `scripts\windows\stop-hub.cmd`; both use port 3000)
- Production: `npm run start` binds 127.0.0.1:3000. It auto-starts at Windows sign-in through the scheduled task "sudo.me" (`scripts\windows\setup-autostart.ps1`, which runs `autostart.ps1` headless).
- After changing code: `scripts\windows\update-hub.cmd` (stop, `npm run build`, restart)
- Schema change: `npx prisma migrate dev --name <name>`
- Password reset: `npm run reset-password -- "NewPassword"`

## Conventions (keep these)
- Money is stored as integer **sen**. Format with `formatRM`. RM inputs are cents-first: typing 1, 2, 3 gives 1.23 (`MoneyInput`). Distance (km) inputs stay plain numbers.
- Dates are UTC-midnight `@db.Date`, handled as "YYYY-MM-DD" strings (`src/lib/dates.ts`). Times are "HH:MM" strings.
- Every server action starts with an owner check (see `src/app/actions/*`).
- `db` (in `src/lib/db.ts`) writes an automatic activity log through a Prisma extension. `rawDb` is unlogged. Never write sensitive text to the activity log.
- AES-256-GCM encryption with `ENCRYPTION_KEY` covers document numbers, uploaded files, journal text, doctor's notes and profile photos. Never export or search these fields.
- `autoComplete="off"` on every form (the owner considers browser autofill a privacy risk).
- UI pieces: `src/components/ui.tsx` (PageHeader, StatCard, Progress, EmptyState), `Modal.tsx`, utilities `card`, `card-hero`, `btn-*`, `input`, `eyebrow`, `title-page`, `title-section`.
- Page grids use container queries (`@container` on `<main>`; `@lg:`, `@3xl:`, `@5xl:`), not viewport breakpoints, because the menu and Today panel take width.

## Layout (redesign, Nov 2026)
- Palette: blush, cream and taupe (light); warm espresso and sand (dark). Tokens live in `:root` and `.dark` in `globals.css`.
- `AppShell.tsx` frames each page: left `Sidebar.tsx` · content with `PageFlowers` · right `TodayPanel.tsx`.
- Sidebar: grouped menu (`src/lib/nav.ts`: Home / Money / Life / Me, Settings at the bottom), **+ New** menu (`NewMenu.tsx`; pages open their add form from `?new=1` via `src/lib/use-open-new.ts`), and a collapsible icon rail (cookie `nav_rail`).
- Ctrl+K search: `SearchPalette.tsx` plus the server action `src/app/actions/search.ts`. It searches names and titles only.
- Today panel: mini calendar, tasks and coming-up items. Shows at 1280px and wider and can be hidden (cookie `today_panel`). The dashboard's `.today-fallback` blocks show when the panel is off.
- Decoration: line-art lilies (`Flowers.tsx`, drawing data in `flower-art.ts`), soft sand circles, terracotta sparkles. The owner's own reference image set this style: large thin-line lilies running off the edges, a feature bouquet over soft circles.

## Modules (all built)
Dashboard · Finance (accounts, income/expense/transfer records, budgets, categories, charts) ·
Bills (Mark paid adds an expense, with undo) & Maintenance (Home & Devices; Vehicles by mileage, no notifications) ·
Goals (savings targets; monthly "to stay on track" is only a recommendation) ·
Records & Documents (encrypted numbers and files, expiry reminders) · Health (checkups, appointments entered by hand) ·
Planner (agenda, calendar, tasks, encrypted journal; per-item reminders) · Profile (photo gallery) ·
Settings (security, activity log, Excel export, printable PDF report, backups, notifications).

Notifications: web push to the laptop only (Brave). The scheduler runs every minute (`src/lib/notify/`).
Backups: automatic daily to `backups/` (JSON of all tables plus encrypted files, newest 14 kept); restore runs in a transaction.

## Rules
- Never commit or print `.env`, `storage/`, `backups/`, `logs/` or `node_modules/` (all in `.gitignore`). Check `git status` before pushing.
- Never change `ENCRYPTION_KEY`; existing encrypted data would become unreadable.
- Stay on Next.js 15. Don't run `npm audit fix --force`.
- The owner approves each step before work starts: propose first, then build.
- Prefer small, focused changes. Avoid unnecessary complex features.

## How the owner uses it
- Opens sudo.me from a **desktop shortcut created in Brave** (installed as an app; it opens in its own window at http://localhost:3000).
- **Laptop only.** Phone access through Tailscale was set up once, then turned off (`tailscale serve --https=443 off`), and the phones were removed from notifications.
- Brave settings needed: Secure DNS off (or set to the current provider), "Upgrade connections to HTTPS" set to Standard (so localhost isn't forced to https), and "Use Google services for push messaging" on (needed for notifications).
- MySQL runs as an Automatic Windows service (XAMPP), so it doesn't need to be started by hand.
- Code is published to the owner's GitHub so future clients can see it.

## Past problems and their fixes
- **"Refused to connect" after an update:** the Hub isn't running, usually because `npm run build` failed. Run `npm run build` to see the error, fix it, then run `update-hub.cmd`.
- **Middleware behind a proxy:** unauthenticated page requests are rewritten (not redirected) to `/login`, with the internal URL forced to `http:`. Redirects built from `req.url` pointed to https://localhost and broke (ERR_SSL, or 500 "wrong version number").
- **iPhone push rejected:** `VAPID_SUBJECT` in `.env` must be a real URL or mailto. The default placeholder was refused by Apple.
- **Brave "Registration failed - push service error":** turn on Google push messaging in Brave and restart it.
- **Visible "next-server" window; closing it stopped the Hub:** auto-start now uses a scheduled task with `conhost --headless`.
- **Startup shortcut unreliable and MySQL not starting:** replaced by the scheduled task plus the MySQL Automatic service.
- **Windows "publisher could not be verified" on scripts:** safe. Unblock in Properties; the setup script also runs `Unblock-File`.
- **`npm install` install-scripts warning:** approve with `npm install-scripts approve prisma` and `@prisma/engines`.
- **VS Code error on importing globals.css:** fixed by `src/css.d.ts` (`declare module "*.css";`).
- **Prisma:** a column named `group` was renamed to `groupLabel` (reserved word).
- **Login alert helper:** must not be exported from a "use server" file (that would expose it publicly). It lives in `src/lib/notify/push.ts`.
- **Windows .cmd files:** keep CRLF line endings, and avoid parentheses inside `echo` lines within `( … )` blocks.

## Ideas discussed, not agreed
LHDN tax relief tagging, net worth trend, debt payoff planner, bank CSV import, two-step login code.
