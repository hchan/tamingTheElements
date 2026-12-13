---
status: done
added: 2026-12-13
priority: medium
---

# Character details reads the IndexedDB save, not the local-storage mirror

`characterDetailsScreen` fell back to a sync `loadSave(activeSaveStorage())` (the local-storage mirror), so an empty or stale mirror with a good
IndexedDB save showed "Unknown character" or an old level/XP. `CharacterDetailsDeps.load` now returns `Promise<SaveV2 | null>` (as garrison), the
default reads `createSaveStore`, `flow.ts` wires `character` to `this.deps.store.load()`, and a result arriving after unmount draws nothing.
