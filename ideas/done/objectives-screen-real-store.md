---
status: done
added: 2026-12-13
---

# Objectives screen saves through the real IndexedDB store

`browserDeps()` in `src/ui/screens/objectives.ts` built `createLocalSaveStore` (the localStorage mirror) for the player save. The screen saves on "Begin next chapter" (`d.store.save(advancedSave(save))`), so the chapter advance went only to the mirror, which is read back only when IndexedDB is empty, and the next IndexedDB save overwrote it. It also loaded a possibly stale mirror.

Fix: `browserDeps()` (now exported) uses `createSaveStore`. Test `src/ui/screens/objectives.idb.test.ts` fails on the old store (chapter stays 0) and passes now.

Seen but out of scope: `garrison.ts` and `main-menu.ts` also have their own `browserDeps()`; not checked here.
