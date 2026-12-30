---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# Back from Challenges showed the World Tour as it was before another tab moved it on

## Goal

With the tour open in two tabs, a tab that had opened Challenges from the resume card drew that card again from its own old
copy on Back: the old stage and continues, though the other tab had gone further. It must show the run as saved now.

## Files

- `src/game/app/tour.ts`
- `src/game/app/tour-two-tabs.dom.test.ts`

## Outcome

Back reads the saved run again when it has changed. Test: `src/game/app/tour-two-tabs.dom.test.ts` (failed before the fix).
No real-browser run.
