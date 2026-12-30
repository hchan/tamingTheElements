---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Start-up applies the stored settings and keys after the clock was moved back

## Goal

With localStorage full and the device clock moved back, see whether newer stored settings or progress are ignored.

## Files

- `src/game/app/main.ts`
- `src/game/app/main-stale-mirror.dom.test.ts`
- `src/game/platform/storage/idb-save-store.ts` (comment only)
- `docs/qa-regressions/2026-12-30-clock-back-keeps-old-settings.md`

## Outcome

One fault. A full localStorage keeps its old copy of the save. At start-up the database's save was applied only when its time
stamp was later than the copy's, so after the clock was moved back the old keys, Display Size, Reduce motion and High contrast
stayed. Any differing stamp now applies the database's save. Progress was not affected: screens load it from the database.
Test: `src/game/app/main-stale-mirror.dom.test.ts` (the clock case fails on the old code).

Not changed: when the live database record is also damaged or missing, a stale copy with a later stamp can still be preferred
to a newer backup (`findNewestGoodCopy`, `readStored`). By reading the code only; it needs three faults at once.
Replays are kept in the order they were added, not by time.

Not proven: no browser run, no real full storage.
