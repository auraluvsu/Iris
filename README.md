# Iris

A local-first task board built with React, TypeScript and Vite. Everything is stored in your browser and works offline. Sign in if you want it synced between devices.

## Features

### Cards

- **Kanban board** with three stages: Yet to Start, Working On and Done. Drag cards between columns, or use the keyboard (dnd-kit's keyboard sensor).
- **Priority** (Urgent, Pressing, Lenient), **due dates** with overdue and due-soon indicators, **tags**, **subtasks** and **links**.
- **Recurring cards** (daily, weekly, monthly). Completing one creates the next occurrence.
- **Search and filters** by text, priority and tag.
- **Archive and undo.** Archive cards to clear the board and restore them later. Destructive actions show an undo toast.

### Lists

Standalone checklist, bullet and numbered lists. A list item can be promoted to a card.

### Calendar

Cards with due dates laid out on a month grid, with an agenda for the selected day.

### Focus mode

Pick up to three cards for today. The selection resets each day (stored per local date).

### Pomodoro timer

- A global work and break timer you can attach to a card. Session counts are kept per card.
- Work, break and long-break lengths, an optional sound and an optional browser notification are set in **Settings**.
- The countdown is based on a wall-clock end time, so it stays accurate in a background tab.

### Stats

Cards completed per day for the last 7 days, and Pomodoro sessions per card.

### Accounts and sync (optional)

- Sign up with email (confirmed by a code) or continue with Google.
- Cards, archive, lists, Pomodoro counts and timer settings sync between devices. Theme, backdrop and the daily focus selection stay on each device.
- Changes made offline are merged when you reconnect. If two devices edit the same card, the last one to sync wins.
- Built on [Neon](https://neon.com) Auth and its Data API, with Row-Level Security. Without the variables in `.env.example`, Iris runs without accounts. See [docs/neon.md](docs/neon.md).

### Settings, backup and themes

- Light, dark or system theme, plus 14 photo backdrops.
- **Export** all data as JSON and **import** it back. Files carry a schema version, and older data is upgraded on load.

### Keyboard shortcuts

Press `?` in the app for the full list.

| Key         | Action                    |
| ----------- | ------------------------- |
| `/` or `n`  | New card                  |
| `s`         | Search cards              |
| `f`         | Focus mode                |
| `p`         | Pause or resume the timer |
| `1` `2` `3` | Cards, Lists, Calendar    |
| `,`         | Settings                  |
| `?`         | Shortcut help             |

### Mobile and offline

- Phone layout at 700px and below: a bottom navigation bar, stage tabs on the board, a floating add button, and bottom-sheet dialogs. Long-press a card to drag it.
- Installable as a PWA. In production a service worker caches the app shell and the Google Fonts files, so the app loads offline after the first visit.

## Getting started

You need Node.js 22 (what CI uses) and npm.

```bash
git clone https://github.com/auraluvsu/Iris.git
cd Iris
npm install
npm run dev
```

The app is at `http://localhost:5173`.

## Scripts

| Command             | What it does                                                       |
| ------------------- | ------------------------------------------------------------------ |
| `npm run dev`       | Vite dev server                                                    |
| `npm run build`     | Production build into `dist/` (does not typecheck)                 |
| `npm run preview`   | Serve the production build locally                                 |
| `npm run typecheck` | `tsc --noEmit`                                                     |
| `npm run lint`      | ESLint                                                             |
| `npm test`          | Vitest unit and component tests (jsdom)                            |
| `npm run test:e2e`  | Playwright end-to-end tests (desktop Chrome and a Pixel 7 profile) |

CI runs typecheck, lint, tests and build, then the Playwright suite. Run `npx playwright install chromium` once before the first e2e run.

## Data and privacy

Without an account, all data stays in `localStorage` on your device. With one, the synced data above is also stored in a Neon Postgres database, where Row-Level Security limits each account to its own rows. It is not end-to-end encrypted. Signed-out visitors never contact Neon. The app also fetches a link's page title when you add a link to a card. That goes through the third-party `api.allorigins.win` proxy. Fonts come from Google Fonts.

## Project layout

```
src/
  App.tsx            shell, page switch, global shortcuts
  pages/             TasksPage, ListsPage, CalendarPage
  components/        modals, drawers, Topbar, BottomNav, Pomodoro, Focus mode
  utils/             storage and migrations, recurrence, stats, import/export, hooks
e2e/                 Playwright specs (desktop and mobile)
public/              backdrops, service worker, manifest
```

See `CLAUDE.md` for conventions and `TODO.md` for open work.
