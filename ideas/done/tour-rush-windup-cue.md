---
status: done
added: 2026-11-30
sim: no
size: S
parent: qa-r123-leftovers item 6
---

# Tour rush wind-up cue

Item 6 of qa-r123-leftovers: the foe holds at 232 px then rushes with no cue at the start of a World Tour fight.

Closed without code (2026-11-30): main already has the cue. `src/game/app/tour-windup.ts` (`mountWindupCue`, wired in `src/game/app/tour.ts`) draws a gathering warm ring on the foe for WINDUP_TICKS before the opening rush, honours reduced motion, and has `tour-windup.test.ts` plus `tests/e2e/tour-windup.spec.ts`. Added by tour-opening-telegraph and tour-windup-e2e-and-sound. Item 6 in qa-r123-leftovers is stale.
