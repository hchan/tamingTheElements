---
status: done
priority: low
added: 2026-12-08
---

# SaveStore.clear() must not throw on storage errors

`createLocalSaveStore().clear()` calls `storage.removeItem` outside `guarded`, so a SecurityError throws synchronously. `createIdbSaveStore().clear()` calls `mirror?.removeItem(SAVE_KEY)` outside its try/catch, so it rejects. The caller (`src/ui/screens/game-master.ts`, `await store.clear()`) does not expect either.

Fix: both `clear()` resolve to undefined and swallow storage errors, as the mirror write in persist already does. Tests: a throwing `removeItem` adapter in `local-save-store.test.ts` and `idb-save-store.test.ts`.
