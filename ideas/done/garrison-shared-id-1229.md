---
status: done
class: bug
added: 2026-12-29
priority: low
size: small
sim: no
---
# Two Garrison heroes with one id are picked apart

## Goal

A stored save (hand-edited or damaged) where two heroes share an id loaded as it was: pressing one row in the Garrison marked
both as chosen, and the team slot could show the other hero.

## Files

- `src/game/platform/storage/unique-hero-ids.ts`
- `src/game/platform/storage/create-save-store.ts`
- `src/game/app/garrison-shared-id-1229.dom.test.ts`
- `docs/qa-regressions/2026-12-29-garrison-shared-id.md`

## Outcome

Every save the store hands out now has unique hero ids; a later hero with a taken id gets `<id>-2` and so on, the same way on
each read, and the next write stores it. Test: `src/game/app/garrison-shared-id-1229.dom.test.ts` (failed on the old code).
No browser run.
