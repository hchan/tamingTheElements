---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# An old localStorage copy no longer beats a newer backup after the clock was moved back

## Goal

With the database's live save damaged or missing, see whether an old localStorage copy can be taken over a newer backup.

## Files

- `src/game/platform/storage/idb-save-store.ts`
- `src/game/platform/storage/idb-mirror-fallback.test.ts`
- `docs/qa-regressions/2026-12-30-old-copy-beats-newer-backup.md`

## Outcome

One fault. A full localStorage keeps its old copy. After the device clock was moved back, that copy was stamped later than the
newer backups, so when the live record was damaged or missing the copy was loaded and progress was lost. A save that cannot
reach localStorage now leaves a note in the database (`meta`, `mirror-behind`), removed by the next database write. While the
note is there a backup, or the repair of a partly lost record, beats the copy. The copy is still taken when nothing else is left.
Test: `src/game/platform/storage/idb-mirror-fallback.test.ts` (six cases fail on the old code).

Not covered: a copy already left behind before this change has no note until the next save that fails to reach it; the note
itself can be refused when the database is full too.

Not proven: no browser run, no real full storage.
