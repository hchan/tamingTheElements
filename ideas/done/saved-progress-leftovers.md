---
status: done
added: 2026-12-24
priority: low
---

# Saved progress: smaller gaps left after the truth check

Found by [saved-progress-truth-check-1224](../done/saved-progress-truth-check-1224.md), read from code only (no test yet), in
rough order of harm.

1. One unknown hero name in the real save rejects the whole save (core `checkSave`), backups included. It is never overwritten, but
   the player has no progress until the save is mended. Only matters if a hero is ever renamed or removed (`sim: yes`, src/core).
2. With localStorage full, the mirror of the real save stays stale, so start-up can apply the old text size, accessibility choices or
   keys (`platform/storage/`).
4. A reload between the World Tour run save and the clear counter write loses that clear (`app/tour-clears.ts`).
6. A replay is written after the match, so a reload at once can drop it.

Items 3, 5, 7, 8 and 9 moved to [save-notices-layout-1224](../done/save-notices-layout-1224.md). Found while doing them, from
code only:

10. Each `createSaveStore` call makes its own memory store (for example `ui/screens/garrison.ts`), so with blocked storage the
    screens do not share progress.
11. Tab wraps inside the screen, so the storage notice's Dismiss button is reached from the keyboard only by Shift+Tab from the
    focused heading.
12. In a live online match the pinned storage notice still lies over the left edge of the arena.

## Outcome

Closed 2026-12-27 (WP saves-update-sound-leftovers-1227).

- 2 fixed: start-up applies the mirror, then re-applies the settings when the store holds a newer save
  (`app/main.ts`, `src/game/app/main-stale-mirror.dom.test.ts`).
- 4 fixed: the won run leaves a small note until its clear is counted, and opening World Tour finishes it without counting twice
  (`app/tour-clears.ts`, `src/game/app/tour-clears.dom.test.ts`).
- 10 fixed: all save stores share one memory store when storage is blocked
  (`platform/storage/create-save-store.ts`, `src/game/platform/storage/create-save-store.test.ts`).
- 12 fixed: the storage notice is hidden during a live online match and returns on the finished arena
  (`tests/repo/online-live-min-text-css.test.ts`, `tests/e2e/online-quick.spec.ts`).
- 1 declined: the check is in `src/core`, and it only matters if a hero is ever renamed or removed. Whoever does that must handle
  old saves then. The save is never overwritten.
- 6 declined: the replay store is IndexedDB and asynchronous. Surviving an instant reload needs a second, synchronous copy of a
  whole replay, to protect one replay entry that no progress depends on.
- 11 declined: Dismiss is reachable by mouse and by Shift+Tab, and changing the tab wrap affects every screen.
