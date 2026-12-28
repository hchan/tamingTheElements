---
status: idea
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
