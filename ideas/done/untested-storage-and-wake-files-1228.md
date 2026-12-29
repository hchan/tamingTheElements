---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Storage, wake and note files with no test of their own

## Goal

Read the source files that no test imports, with their callers, and fix the faults a player could meet: storage refused or full, a
damaged value, a second tab, a laptop sleeping and waking, listeners left behind and callbacks that run after teardown.

## Files

- `src/game/platform/storage/watch-stored-key.ts`
- `src/game/platform/wake-watch.ts`
- `src/game/platform/cc-dr-window.ts`
- `src/game/app/owed-fights.ts`
- `src/game/a11y/pause-aside.ts`
- `src/game/cinematics/text-backing.ts`
- `src/game/input/press-queue.ts`
- `src/game/fx/super-area-paint.ts`
- `src/game/fx/super-area-pictures.ts`

## Acceptance

Each fault fixed has a test that fails before its fix. A clean result is valid.

## Outcome

No fault found, so no source file changed. The first three files were already recorded as clean in
`untested-input-and-platform-files-1228.md` and came out clean again.

- `watch-stored-key.ts`: every caller stops listening on teardown. It ignores a whole-storage clear from another tab, which
  the game never does.
- `wake-watch.ts`: both pause screens stop it on teardown (`src/game/app/sleep-and-wake-1228.dom.test.ts`).
- `cc-dr-window.ts`: one constant, pinned by `tests/repo/cc-dr-tracker-drift.test.ts`.
- `owed-fights.ts`: sound, but no test failed with the guard for a dropped fight removed (without it, a New game during a slow
  save that then fails brings the old game's fight back). Now pinned by `src/game/app/owed-fights.test.ts`.
- `super-area-pictures.ts`: sound, but no test failed with up and down casts turned the wrong way round. Now pinned by
  `src/game/fx/super-area-pictures.test.ts`.
- `super-area-paint.ts`, `press-queue.ts`, `pause-aside.ts`, `text-backing.ts`: sound, and covered through their callers.

The `tools/sim` files on the list are developer tools and were not read.

Unproven: no browser run, no real sleep and no real second tab.
