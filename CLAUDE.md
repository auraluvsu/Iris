# CLAUDE.md

Guidance for LLM sessions working in this repo. Read this first, then `TODO.md` for current priorities.

## What this is

**Iris** (package name `task-tracker`) is a local-first React + TypeScript + Vite task board. All data lives in the browser's `localStorage`. Optional accounts sync it through Neon Auth and the Neon Data API, called directly from the browser. There is no server of our own. See `docs/neon.md`.

Features:

- **Cards** page: a three-column kanban board (`todo` → `inprogress` → `done`) with drag-and-drop (`@dnd-kit`, pointer and keyboard), priority status (`urgent` / `pressing` / `lenient`), due dates, tags, recurrence (`daily` / `weekly` / `monthly`), subcards, and links. Search and filter bar. Archive and restore, with an undo toast for delete and archive.
- **Lists** page: standalone checklist, bullet, or numbered lists. An item can be turned into a card.
- **Calendar** page: month view of cards by due date. Click a card to edit it, or an empty day to add one.
- **Focus mode**: pick up to 3 cards per day. Selection is stored under `focus-YYYY-MM-DD`.
- **Pomodoro**: a global timer that can be attached to a card. Work, break, and long-break lengths are configurable, with optional sound and browser notification at the end of a phase. Session counts are kept per card and persisted.
- **Stats**: cards completed per day (last 7 days) and Pomodoro sessions per card.
- **Settings**: theme (dark / light / system), Pomodoro options, and JSON export and import (merge or replace).
- **Accounts and sync** (optional, off without the `VITE_NEON_*` variables): email with a code, Google, password reset, and sync of cards, archive, lists, Pomodoro counts and settings.
- **Keyboard shortcuts**: press `?` in the app for the list. The table lives in `utils/shortcuts.ts`.
- **Backdrops**: 14 photo backdrops (`public/backdrops/*.webp`) plus a default.
- **PWA**: web manifest and a service worker (`public/sw.js`), registered in production builds only. The app works offline after the first load.

## Commands

```bash
npm run dev         # Vite dev server (port 5173)
npm run build       # vite build → dist/ (does NOT typecheck)
npm run typecheck   # tsc --noEmit (strict)
npm run lint        # eslint .
npm run format      # prettier --write .
npm test            # vitest run (jsdom). Excludes e2e/
npm run test:watch  # vitest watch
npm run test:e2e    # playwright (starts the dev server itself)
```

The first e2e run needs a browser: `npx playwright install chromium`. CI (`.github/workflows/ci.yml`) runs typecheck, lint, test, build, and e2e on pull requests.

Before calling work done, run `typecheck`, `lint`, and `test`. Run `test:e2e` when you change UI behavior.

## Layout

```
src/
  main.tsx              entry; wraps <App/> in StrictMode
  App.tsx               shell: Topbar, page switch (tasks|lists|calendar), global shortcuts, dialogs
  types.ts              Card, Subcard, LinkItem, CardStatus, CardStage, Recurrence, TaskList, ListItem
  pages/
    TasksPage.tsx       kanban board, DnD, archive, undo, filters, backdrop state. Also contains Column, SortableCard, CardChip
    ListsPage.tsx       list sidebar and items
    CalendarPage.tsx    month grid of cards by due date (day picker plus agenda on phones)
  components/
    Topbar.tsx          nav tabs + Focus / Export / Stats / Settings buttons (icon-only, no tabs on phones)
    BottomNav.tsx       page tabs shown at the bottom on phones
    ActionSheet.tsx     bottom sheet of actions (the card "⋯" menu on phones)
    CardModal.tsx       create/edit card (tags, repeat, subcards, links, due date, status)
    FocusMode.tsx       daily 3-card focus overlay
    PomodoroTimer.tsx   PomodoroInline (per card) and PomodoroFloating
    ArchiveDrawer.tsx   archived cards: restore or delete
    BackdropPicker.tsx  backdrop grid
    BackdropLayers.tsx  crossfade background layers
    FilterBar.tsx       search and filters for the board
    SettingsModal.tsx   theme, Pomodoro options, export and import
    AccountModal.tsx    sign up, sign in, password reset, sync status, sign out
    StatsPanel.tsx      weekly stats
    ShortcutsHelp.tsx   keyboard shortcut overlay
    UndoToast.tsx       "Deleted / Archived ... Undo" toast
    TagChip.tsx         colored tag pill
  utils/
    storage.ts          load / save / validators / schema version. All localStorage access goes through here
    pomodoroContext.tsx PomodoroProvider (global timer state). The hook is usePomodoro in types.constants.ts
    pomodoroSettings.ts settings and session storage, long-break rule
    pomodoroAlerts.ts   sound and notification at the end of a phase
    recurrence.ts       next due date, moveToStage (stamps completedAt, spawns recurring cards)
    cardOps.ts          upsertCard (shared by the board and the calendar)
    filterCards.ts      search and filter logic
    importData.ts       parse and apply an exported JSON file
    exportData.ts       exportJSON()
    stats.ts            weekly completions, sessions per card
    calendar.ts         month grid helpers
    tags.ts             tag normalizing and colors
    theme.ts            dark / light / system
    shortcuts.ts        key to action mapping, shared with the help overlay
    useFocusTrap.ts     focus trap hook for dialogs
    useMediaQuery.ts    useMediaQuery / useIsMobile (MOBILE_QUERY, max-width 700px)
    sheetStyles.ts      SHEET_OVERLAY / SHEET_MODAL: bottom-sheet overrides for dialogs on phones
    neon.ts             lazy Neon client, accountsEnabled
    auth.ts             every auth call, and readable errors
    accountContext.tsx  AccountProvider (who is signed in). The hook is useAccount in useAccount.ts
    useSync.ts          when to sync, sync status, signing out
    sync.ts             one sync: pull, merge, write locally, push
    syncMerge.ts        three-way merge (pure)
    syncData.ts         localStorage keys <-> sync records
    syncRemote.ts       reads and writes public.records
    dueDate.ts, list.ts, listToCard.ts
  test/setup.ts         jest-dom matchers; clears localStorage after each test
  test/render.tsx       renderWithPomodoro() and makeCard() helpers
e2e/                    Playwright tests. smoke.spec.ts runs on desktop Chrome, mobile.spec.ts on a Pixel 7 (see playwright.config.ts)
db/migrations/          SQL for the Neon database, applied by hand (docs/neon.md)
db/tests/rls.sql        checks that users can't reach each other's rows
public/sw.js            service worker. manifest.webmanifest and icons/ sit next to it
```

Tests are colocated next to their source (`*.test.ts` in `utils/`, `*.test.tsx` for components). Unit and component tests run in jsdom. User-facing flows are covered in `e2e/`.

## Data model and storage

localStorage keys (all values are JSON):

| Key                | Shape                                                                        |
| ------------------ | ---------------------------------------------------------------------------- |
| `cards`            | `Card[]` (active cards)                                                      |
| `archived`         | `Card[]` (each has `archivedAt`)                                             |
| `lists`            | `TaskList[]` with `{id, name, type: "checkbox"\|"bullet"\|"numeric", items}` |
| `backdropId`       | string, e.g. `"default"` or `"photo-3"`                                      |
| `focus-YYYY-MM-DD` | `string[]` of card ids                                                       |
| `pomodoroSessions` | `{[cardId]: number}` completed work sessions                                 |
| `pomodoroSettings` | `{workMins, breakMins, longBreakMins, longBreakEvery, sound, notify}`        |
| `theme`            | `"dark"`, `"light"`, or `"system"`                                           |
| `account`          | `{id, email}` of the signed-in user, or `null`                               |
| `sync`             | `{userId, base}`: whose data this is, and a hash per record at the last sync |
| `schemaVersion`    | number, currently `1`                                                        |

`Card` has optional `tags`, `repeat`, `completedAt`, and `archivedAt`. Optional means old data stays valid without migration.

Read and write through `utils/storage.ts` (`load` never throws and can validate, `save` swallows quota errors). When you change a shape, update `types.ts`, `exportData.ts`, `importData.ts` (it sanitizes every field), and every reader. Bump `SCHEMA_VERSION` only for a breaking change, and add the migration to `MIGRATIONS` in `utils/storage.ts` in the same commit (keyed by the version it upgrades from). `runMigrations()` runs at startup, stamps after each step, and leaves data from a newer app alone. There are no migrations yet.

### Sync

Each card, list, Pomodoro count and setting is one row in `public.records`. When you change a synced shape, also check `syncData.ts`. A new synced key needs an entry in `SYNCED_KEYS`, `toSnapshot`, `fromSnapshot` and `parseRow`. A new kind also needs the `check` constraint in the database.

## Conventions

- **Inline styles.** Styling is mostly `style={...}` objects at the bottom of each file, using CSS variables from `src/index.css` (`var(--jade)`, `var(--urgent)`, `var(--border)`, …). Fonts are DM Mono (labels) and the body font. Follow the existing pattern and don't add a CSS framework.
- **Explicit return types.** Handlers are typed as `(): void =>`. Components use `export default function Name(props: Props)`, with an `interface NameProps` above each component.
- **Prettier** formats the whole repo (`.prettierrc`: double quotes, semicolons, trailing commas, 100 columns). Run `npm run format` before committing.
- **Stage and status values** are string literal unions in `types.ts`. Meta maps (`STATUS_META`, `STAGE_META`) are defined in the file that renders them.
- **Dates** are `YYYY-MM-DD` strings. Parse with `new Date(d + 'T00:00:00')` to avoid timezone shifts.
- **IDs** come from `crypto.randomUUID()`.

## Gotchas

- Use `load()` / `save()` from `utils/storage.ts` instead of `JSON.parse(localStorage...)`.
- `pomodoroContext.tsx` keeps phase, remaining time, and card id in refs and computes each transition once per tick. Do not call setters inside other `setState` updaters: they run twice under StrictMode and used to inflate session counts. `pomodoroContext.test.tsx` covers this.
- Moving a card to `done` must go through `moveToStage()` (drag, modal save via `upsertCard`, and Focus mode all do). It stamps `completedAt` and creates the next copy of a recurring card.
- Every dialog needs `role="dialog"`, `aria-modal="true"`, and `useFocusTrap`. Page shortcuts stand down when `[aria-modal="true"]` or `.modal-enter` is in the DOM.
- Use theme variables for colors (`var(--on-jade)`, `var(--jade-text)`, `var(--surface)`), not hex values, so the light theme works. Muted and faint text colors were tuned for WCAG AA contrast. Re-check if you change them.
- **Mobile** is one breakpoint, `max-width: 700px`, read with `useIsMobile()`. Branch on it in the component, not with CSS media queries, so the markup can differ (bottom nav, stage tabs, FAB). Hover-only controls do not work on touch: give phones an always-visible control instead (the card "⋯" sheet, visible list item actions). Touch targets are at least 40px. Inputs are 16px on phones (`index.css`) so iOS does not zoom on focus. Size full-height things with `dvh`, not `vh`, and add `env(safe-area-inset-*)` padding at screen edges.
- Stacking: `.app-shell` is the one stacking context (`isolation: isolate`). Do not add `z-index` plus `position` to a page root, or its dialogs will render under the top bar and bottom nav. Layers: top bar 10, bottom nav 20, FAB 30, dialogs 100+.
- On touch, dragging a card needs a 220ms press (`TouchSensor`), so a normal swipe still scrolls. Buttons inside a card must stop `mousedown` and `touchstart` as well as pointer events, or pressing them starts a drag.
- Keyboard drag-and-drop: Space picks up and drops, arrows move, Escape cancels, Enter edits. dnd-kit attaches its key listeners a tick after pickup, so e2e tests pause between presses.
- `public/sw.js` handles same-origin GET requests plus the Google Fonts hosts (so typefaces work offline), and is registered only when `import.meta.env.PROD`. Bump `CACHE` in it if you change the caching strategy.
- The Pomodoro countdown comes from an end timestamp (`endAtRef`), not from counting ticks, so background-tab throttling does not slow it. The interval only refreshes the display.
- Dates used as keys (`focus-YYYY-MM-DD`) are local dates from `toDateString()`, never `toISOString()`, which is UTC.
- `CardModal.addLink()` fetches each link's `<title>` through `https://api.allorigins.win/get?url=…`. This sends every URL the user adds to a third-party proxy. Keep this in mind for any change near it.
- Sync compares this device, the server, and the last agreed state (`sync.base`). An item in the base but missing locally is deleted for every device, so never empty or drop a synced key directly. Use `clearDevice()` or `takeOver()`.
- `syncOnce()` must not `await` between reading and writing localStorage, or an edit made in between is lost.
- Pages keep their own copy of stored data. Subscribe to `onReplaced()` in any component that does, or it will save stale data over a sync or another tab's change.
- Every table the Data API can reach needs RLS and policies in the migration that creates it. Run `db/tests/rls.sql` after changing one.
- `VITE_*` variables are public. Never put `DATABASE_URL` in one.
- `dist/` is git-ignored. Don't commit build output.
- The README was rewritten for the current feature set. If it disagrees with the code, trust the code and fix the README.
- There is no router. Navigation is `useState` in `App.tsx`.

## Working in this repo

- Keep changes small and in the style of the file you touch. Don't refactor across files unless asked.
- Don't add dependencies without a reason. The dependency list is short on purpose.
- Don't add network calls without asking. The app must keep working signed out and offline. Today it only contacts Neon (once signed in) and the link-title proxy noted above.
- Commit messages mostly follow Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`, `test:`). A few older commits don't.
