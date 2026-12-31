# TODO

Updated 2026-12-15 (mobile layout added). The earlier "Top 5 Pressing Items" are all done (typecheck, lint, Pomodoro double-count, link-title proxy disclosure, README). Every roadmap item below is implemented on the `feat/roadmap` branch. Each has a GitHub issue.

#6 (Neon) is implemented as optional accounts and sync. `docs/neon.md` lists what is left before real users sign up. Not started on purpose: #7 (remove localStorage). It needs an owner decision first, since sync relies on local storage and removing it would end offline use.

## Features

### Cards board

- [x] **Search and filter cards.** (#9) Text search plus filters for status (`urgent` / `pressing` / `lenient`), stage, and due state. Filtering is client-side over the `cards` array.
- [x] **Tags on cards.** (#10) Free-form colored tags on a card, with a tag filter. Needs a `tags: string[]` field in `types.ts`, and updates to `exportData.ts` and `CardModal.tsx`.
- [x] **Recurring cards.** (#11) Repeat daily, weekly, or monthly. When a recurring card is moved to `done`, create the next one with the new due date.
- [x] **Undo for archive and delete.** (#12) Show a short-lived toast with an Undo action instead of acting immediately.
- [x] **Calendar view.** (#13) A month view of cards by due date, as a third page next to Cards and Lists.
- [x] **Convert a list item to a card.** (#14) An action on a `ListsPage` item that creates a card from it.

### Focus and Pomodoro

- [x] **Persist Pomodoro sessions.** (#15) `sessions` is in-memory only, so counts reset on reload. Store them under a new localStorage key and include them in the export.
- [x] **Configurable Pomodoro durations.** (#16) Let the user set work and break lengths (currently fixed at 25/5) and a long break every 4 sessions.
- [x] **Alert when a Pomodoro phase ends.** (#17) A sound and an optional browser notification, both opt-in.
- [x] **Weekly stats.** (#18) Cards completed per day and Pomodoro sessions per card, shown in a small review panel.

### App-wide

- [x] **Import JSON.** (#19) The counterpart to Export. Validate the shape and ask whether to merge or replace.
- [x] **Keyboard shortcuts.** (#20) New card, open Focus, switch pages, and start or pause the timer, with a `?` help overlay.
- [x] **Light and dark theme.** (#21) Add a theme toggle that swaps the CSS variables in `src/index.css`.
- [x] **Installable offline PWA.** (#22) Add a manifest and a service worker so it works offline. The app has no backend, so this fits.

### Mobile

- [x] **Phone layout.** Under 700px: compact top bar, bottom tab bar, one board column at a time with stage tabs, a new-card button, a "⋯" action sheet per card (move, archive, delete), filters behind a toggle, dialogs as bottom sheets, a calendar day picker with an agenda, and a list tab strip. Long-press drags a card on touch. Covered by `e2e/mobile.spec.ts`.
- [ ] Not verified on a real iOS Safari or Android device yet. The checks so far run in emulated Chromium (Pixel 7, iPhone 13 viewport). Worth a pass for the notch, the keyboard resizing the page, and the long-press drag feel.
- [x] Focus mode and the Archive drawer now get phone padding, a 44px close button and 44px archive action buttons. They are still the same layouts, not redesigned for phones.

## Quality and maintenance

- [x] **Accessibility pass.** (#23) Keyboard drag-and-drop for cards (`@dnd-kit` keyboard sensor), labels on icon buttons, focus trapping in modals, and a check of color contrast over the photo backdrops.
- [x] **Storage helper with validation and versioning.** (#24) Replace the scattered `JSON.parse(localStorage...)` calls with one `load()` / `save()` module that validates shapes and stores a schema version. This is also a good first step for #6 and #7.
- [x] **Component tests.** (#25) Only `src/utils/` has tests. Add React Testing Library tests for `CardModal`, `FocusMode`, and the Pomodoro UI.
- [x] **Playwright e2e setup.** (#26) `npm run test:e2e` calls `playwright test`, but there is no config or test. Add a config and a smoke test (create card, drag it, archive it).
- [x] **CI workflow.** (#27) A GitHub Action that runs `typecheck`, `lint`, and `test` on pull requests.
- [x] **Docs follow-ups.** (#28) Remove the now-fixed Pomodoro StrictMode warning from `CLAUDE.md` Gotchas, and document the new features as they land.

## Noticed while building these

- [x] Focus mode keyed the day on the UTC date. It now uses the local date.
- [x] The Pomodoro timer drifted in background tabs. The countdown now comes from an end timestamp and catches up after a throttle or sleep.
- [x] Fonts were not cached offline. The service worker now caches the Google Fonts stylesheet and files (they are cached after the first online visit). Self-hosting is still an option if the Google request itself is a concern.
- [x] No migration path for stored data. `runMigrations()` and an empty `MIGRATIONS` table are in `utils/storage.ts`.
- [x] Large unused `public/*-unsplash.jpg` originals removed.
- [x] `README.md` rewritten for the current feature set, including the Calendar page, Settings, shortcuts, mobile layout, and offline use.
- [x] Cards completed before `completedAt` existed can't be dated, so they stay out of the weekly chart. The stats panel now says how many are affected.
- [ ] Pomodoro: if a phase ends while the tab is hidden, the alert fires when the timer next ticks (at most about a second after the tab wakes). A service worker or a Web Worker timer would be needed for on-time alerts in a fully frozen tab.
