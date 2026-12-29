---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Gem chips, Bubble pops and the bench heal plus now show what the rules do

A hunt for places where the screen and the gem or magic rules disagree. Three were found; all are view-only fixes.

## Files

- `src/game/hud/hud-status-chips.ts`
- `src/game/hud/hud-status-chips.test.ts`
- `src/game/fx/gem-view.ts`
- `src/game/fx/gem-view.test.ts`
- `src/game/hud/bench-heal-ready.ts`
- `src/game/hud/bench-heal-ready.test.ts`
- `src/game/hud/hud-portraits.ts`
- `src/game/hud/hud-portraits-support.test.ts`
- `ideas/done/gems-and-orbs-shown-true-1228.md`

## Outcome

- In 2v2 and 3v3 the gem power-up chip never appeared, because the chip row took "this side has a bench" to mean the hero was
  benched. Test: `src/game/hud/hud-status-chips.test.ts`.
- A Bubble guard spent itself on a hit with nothing on screen: the hit just did no damage. The water hero now gives a water
  burst. Test: `src/game/fx/gem-view.test.ts`.
- With magic on, the heal plus on a bench chip stayed bright while the team had no orb to pay for the heal. It now dims.
  Test: `src/game/hud/hud-portraits-support.test.ts`.

Seen but left alone: the Giant ring is measured from the already-grown box, and no sound marks a Bubble pop
(`src/game/audio` belonged to another hunt). Nothing was checked in a browser.
