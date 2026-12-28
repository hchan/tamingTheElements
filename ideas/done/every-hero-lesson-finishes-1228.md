---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Every hero's drill ticks a self-cast even from a held key, and names moves as the hero panel does

## Goal

The eleven general lessons were checked for finishing only by the player's own action. Check the same, and the words, for the
drill of every released hero reached from the hero panel.

## Files

- `src/game/app/hero-drill-steps.ts`
- `src/game/app/hero-drill-steps.test.ts`
- `src/game/app/tutorial.ts`
- `src/game/app/tutorial.dom.test.ts`
- `src/game/app/tutorial-sim-testkit.ts`
- `src/game/app/tutorial-finishable-sim.dom.test.ts`

## Outcome

- A heal or boost step did not finish while its key was held or mashed after an earlier cast (seen for Lavax and Umbrel): the
  cast came back the tick the cooldown ended, so the screen's 100 ms look at the action bar never saw "ready". A fall of the
  cooldown now counts as a cast.
- Ishimi's first drill card read "Circus Of Slime"; drill titles now use the hero panel's names.
- Guard test for every released hero: `src/game/app/tutorial-finishable-sim.dom.test.ts` finishes each drill by its cards, leaves
  every step idle for two minutes, and holds a late self-cast key. The held-key case failed before the fix.
