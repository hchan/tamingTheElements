---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The arena's music and particles follow the player's hero, and the Air Bonus Stage never comes up.

Picks outside the fight rules, found while reading the code.

- Stage music and the stage particles are chosen from the player's hero element, not from the arena the match is in, so a fire
  hero hears the fire score on every arena, rematches included.
- A World Tour has nine stages, so its three Bonus Stages are always Ice, Earth, Fire: Air is in the list and never reached.

## Files
`src/game/scenes/arena-setup.ts`
`src/game/scenes/arena-logic.ts`
`src/game/scenes/arena-setup.test.ts`
`src/game/app/tour-bonus.ts`
`src/game/app/tour.ts`
`src/game/app/tour-bonus-leave.dom.test.ts`
