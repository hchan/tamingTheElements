---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# A damaged saved replay is not offered as a Training ghost

## Goal

A saved replay whose recorded commands are damaged must not stop a Training fight from restarting.

## Files

- `src/game/app/training-ghost-pick.ts`
- `src/game/app/damaged-ghost-record.test.ts`

## Outcome

Such a record was listed as a ghost; choosing it threw when the fight was built again, and a huge run length would
have been allocated in full. Only records with whole command streams of match length are now offered.
Test: `src/game/app/damaged-ghost-record.test.ts` (seeded, fails on the old code).
