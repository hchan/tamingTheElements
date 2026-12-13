---
status: done
added: 2026-12-13
---

# Tour clears reach the IndexedDB save

A won World Tour added 1 to `tourClears` only in the localStorage copy; the real save lives in IndexedDB, so the next save overwrote the
mirror and the Tour title vanished. `tour-clears.ts` and `tour-summary.ts` now use `createSaveStore` (IndexedDB mirrored to localStorage)
instead of a localStorage-only store. Test: `src/game/app/tour-clears.idb.test.ts`.
