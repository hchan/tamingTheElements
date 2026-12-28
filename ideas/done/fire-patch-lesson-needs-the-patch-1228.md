---
status: done
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The fire patch lesson only finishes on a hit landed while the hero stands on a patch

## Goal

In practice, if the hero stands on a patch when a round ends (for example after knocking the foe out during the Guard lesson) or
when the practice fight restarts, the next round puts the hero back at the start spot but the lesson still believes it is on the
patch. Lesson 8 then completes on the first hit from the start spot, so the player is never made to use the patch.

## Files

- `src/game/fx/sim-event-bridge.ts`
- `src/game/fx/sim-event-bridge-more.test.ts`
- `src/game/app/tutorial-steps.ts`
- `src/game/app/tutorial.ts`
- `src/game/app/tutorial-inputs-sim.dom.test.ts`

## Outcome

Fixed: the event bridge now passes the round start to the lesson rule, which forgets that the hero stood on a patch (a restarted
practice fight opens with the same event). Test `src/game/app/tutorial-inputs-sim.dom.test.ts` plays the real sim on three seeds
and failed on all three before the fix. The same file checks that every key a lesson or drill names sends the command that
finishes the step, and `src/game/app/tutorial-saved.dom.test.ts` checks that the finished marks are written by the real storage
code; both of those found nothing.
