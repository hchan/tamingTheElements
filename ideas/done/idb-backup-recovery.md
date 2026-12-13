---
status: done
added: 2026-12-13
priority: medium
---

# IndexedDB backup recovery gaps

In `src/game/platform/storage/idb-save-store.ts`: (1) when the live save was corrupt, a failing `put` of the restored backup (quota, aborted
transaction) turned `load()` into a storage error and lost the good backup in hand; (2) when the `saves` record was missing and the mirror
held no save, `load()` returned an empty state and the next `save()` trimmed the backups.

Fixed: a shared `restore()` returns the backup even if the write-back throws (console.warn). A missing `saves` record with an empty mirror now
uses the newest good backup. Tests in `idb-recovery.test.ts`.
