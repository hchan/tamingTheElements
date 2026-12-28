---
status: done
added: 2026-12-28
priority: high
size: small
sim: no
class: bug
---
# A damaged save is explained on screen, and another tab's save or a healthy localStorage copy is kept

## Goal

Damaged save handling is covered only by unit tests. Damage the save in the game's own storage, reload, and look at the screen:
one bad field, a save that cannot be read at all, an empty Garrison, and a failed save followed by "Retry saving". Fix what a
player would notice.

## Files

- `ideas/done/damaged-save-in-browser-1228.md`
- `tests/e2e/damaged-save.spec.ts`
- `tools/ci/test-tiers.json`
- `tools/ci/touched-specs.json`
- `tools/ci/e2e-durations.json`
- `src/ui/screens/settings.ts`
- `src/ui/screens/settings-sections.ts`
- `src/ui/screens/settings.dom.test.ts`
- `src/game/app/main.ts`
- `src/game/app/main-stale-mirror.dom.test.ts`
- `src/game/platform/storage/save-store.ts`
- `src/game/platform/storage/notices.ts`
- `src/game/app/notice-banner.ts`
- `src/game/app/notice-banner.dom.test.ts`
- `src/game/platform/storage/idb-save-store.ts`
- `src/game/platform/storage/idb-recovery.test.ts`
- `src/game/platform/storage/idb-save-store.test.ts`
- `src/game/platform/storage/idb-mirror-fallback.test.ts`
- `src/ui/screens/settings-start-over.dom.test.ts`

## Outcome

Seen in Chromium on the PC (2026-12-28):

- One bad field (display size, or one unknown hero): the menu says what was reset, the rest is kept. No fault.
- A save that cannot be read (cut-off text, or a record of the wrong shape, no backup): three faults. The menu said nothing while
  nothing was being kept; Settings showed the validator's own words; without an export file there was no way to save again.
  World Tour and Versus still opened.
- Every hero lost: World Tour, Versus, Online, Settings and Help open, a Versus fight starts, the Garrison says "No heroes yet."
  with Back. No fault.
- Saving fails (quota), "Retry saving" fails, then Main Menu and browser Back: the retry is still offered, succeeds, and the XP is
  there after a reload. No fault.

Fixed: a notice at start-up points to Settings; Settings says the save is damaged and offers "Start a new save" (asks first; not
offered for blocked storage or a newer version's save); a record nothing can read is set aside in the database before a save
replaces it; the start-up notice is taken back once the save is replaced. Tests: `src/game/app/main-stale-mirror.dom.test.ts`, `src/ui/screens/settings.dom.test.ts`,
`src/game/app/notice-banner.dom.test.ts`, `src/game/platform/storage/idb-recovery.test.ts`, and in the browser `tests/e2e/damaged-save.spec.ts` (long gate: edge case).

Fixed after review: "Start a new save" reads the save again after the confirm and writes only if it is still damaged, so another
tab's save is kept and shown (`src/ui/screens/settings-start-over.dom.test.ts`). When the database record cannot be read, a
healthy localStorage copy is used instead of reporting damage, and it beats an older backup, never a newer one; text in
localStorage that cannot be read is set aside before a save replaces it (`src/game/platform/storage/idb-mirror-fallback.test.ts`).

Left: the review's Minors (their text did not reach the builder); and, read from the code and not tested, a missing database
record with an unreadable localStorage copy still reports damage even when a backup is good.

Unproven: browsers other than Chromium; a browser without IndexedDB, where unreadable text is not set aside before a new save;
the two review fixes are tested against a simulated IndexedDB, not in a real browser.
