---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A World Tour win the save refused is written on a later visit

## Goal

Look for faults from a reload or closed page mid-way. One found: a refused clear count was said on the victory card and then
forgotten, so the win never counted towards the Tour title.

## Files

- `src/game/app/tour-clears.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/tour-clear-refused.dom.test.ts`
- `src/game/app/tour-clears.dom.test.ts`
- `docs/qa-regressions/2026-12-29-refused-tour-clear-forgotten.md`

## Outcome

The note of an uncounted win now stays until a write takes it: each visit to the World Tour tries again, several wins add up,
and it is never added to another game. New game drops it. Test: `src/game/app/tour-clear-refused.dom.test.ts`.

Not proven: no browser run. With localStorage refusing even the small note, it is held only while the page is open. The retry
runs only when the World Tour is opened.
