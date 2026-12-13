---
status: done
added: 2026-12-13
priority: medium
---

# IndexedDB backup restore did not update the localStorage mirror

`current()` in `src/game/platform/storage/idb-save-store.ts` restored the newest good backup into IndexedDB when the live save was corrupt, but
left the localStorage mirror (usually corrupt too) untouched. Menus read the mirror (`loadSave(activeSaveStorage())`), so after the "most recent
backup was restored" notice they showed an empty game, and a New Game overwrote the restored backup.

Fixed: the restore also writes the backup to the mirror, best effort like `persist`. Tests in `idb-recovery.test.ts` cover the mirror content and
a throwing mirror.
