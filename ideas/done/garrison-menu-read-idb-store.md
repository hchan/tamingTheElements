---
status: done
added: 2026-12-13
priority: medium
---

# Garrison screen reads the IndexedDB save, not the local-storage mirror

The Garrison screen read the save synchronously from the local-storage mirror (`loadSave(activeSaveStorage())`). The IndexedDB store holds the
real save; its mirror write is best-effort (a failing `setItem` is swallowed) and a backup restore does not update the mirror. The garrison could
show an old roster or "No heroes yet." and `buildMatchSetup` built from the old save. Same bug the objectives screen had (7195cdc28).

Fix: `GarrisonDeps.load` is now async and goes through the shared `SaveStore` (tester-aware `deps.store` in `flow.ts`, `createSaveStore` in the
browser deps). The screen shows a loading line and drops the result if unmounted. Test: `src/ui/screens/garrison.idb.test.ts`.

Follow-up: the main menu (`main-menu.ts`, which also exports `loadSave`) may read the mirror the same way; not touched here.
