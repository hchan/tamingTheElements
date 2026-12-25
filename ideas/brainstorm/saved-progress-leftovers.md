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
3. A `saves` record in IndexedDB that is not an object reads as empty, without trying the backups.
4. A reload between the World Tour run save and the clear counter write loses that clear (`app/tour-clears.ts`).
5. The Board game open in two tabs is last write wins, with no warning (the World Tour now warns).
6. A replay is written after the match, so a reload at once can drop it.
7. With neither IndexedDB nor localStorage, `createSaveStore` keeps the save in memory and the save screens can read as saved.
8. The storage notice banner is in the page flow (all notices, not only the new ones): over the Board at 1280x720 it pushes the page
   39 px past the window, so the bottom row is cut off until Dismiss is pressed (seen in the browser run).
9. The World Tour save note on the team picker sits flush left while the page is centred (cosmetic).
