---
status: idea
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

Items 3, 5, 7, 8 and 9 moved to [save-notices-layout-1224](../in-progress/save-notices-layout-1224.md). Found while doing them, from
code only:

10. Each `createSaveStore` call makes its own memory store (for example `ui/screens/garrison.ts`), so with blocked storage the
    screens do not share progress.
11. Tab wraps inside the screen, so the storage notice's Dismiss button is reached from the keyboard only by Shift+Tab from the
    focused heading.
12. In a live online match the pinned storage notice still lies over the left edge of the arena.
