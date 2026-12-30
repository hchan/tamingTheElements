---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---

# A drawn tour fight keeps saying why after a reload, and the open Challenges card follows the Ladder rung

## Goal

A drawn World Tour fight said "a draw counts as a defeat" on the card only until the page was reloaded or left. The open
Challenges card kept the old Ladder rung after another tab climbed, though its fight used the new one.

## Files

- `src/game/app/tour-model.ts`
- `src/game/app/tour.ts`
- `src/game/app/tour-cards.ts`
- `src/game/app/gave-up-note.ts`
- `src/game/app/tour-challenges.ts`
- `src/game/platform/climb-record.ts`
- `src/game/app/tour-two-tabs.dom.test.ts`

## Outcome

The saved run remembers a draw, and the Ladder line is rewritten when the other tab climbs. Test:
`src/game/app/tour-two-tabs.dom.test.ts` (failed before the fix). Screenshot of the card after a reload:
`docs/qa/tour-drawn-card-1229.png` (a seeded save on the PC). The rung line has no screenshot: only its number changes.
