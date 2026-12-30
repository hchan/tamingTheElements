---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A full disk no longer hides the save that is still readable

## Goal

Find faults when browser storage is full.

## Files

- src/game/platform/storage/idb-save-store.ts
- src/game/platform/storage/idb-full-load.test.ts
- docs/qa-regressions/2026-12-30-full-disk-hides-save.md

## Outcome

Two faults. A load that first had to copy the localStorage save into the database (first run, or saves made while the database
was refused) failed altogether when the database could not be written, so no screen showed the progress and it could not be
exported. It now hands back that copy, and the next save tries the database again. A write that aborted early also left an
unhandled rejection in the console; it is now only reported as a failed save.
Test: `src/game/platform/storage/idb-full-load.test.ts` (all three tests fail on the old code).

Not proven: no browser run, no real full disk.
