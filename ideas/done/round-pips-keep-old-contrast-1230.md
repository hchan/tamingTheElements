---
status: done
priority: low
added: 2026-12-30
sim: no
class: bug
size: S
---

# round-pips-keep-old-contrast-1230

Goal: the round pips were drawn only when a round was won. When the system contrast setting changed during a fight, the
rest of the HUD followed and the pips kept the old colours until the next round was won (the whole match, for 0-0 pips).

Test: `src/game/scenes/hud-pips-contrast.dom.test.ts` (real sim, fails without the fix).

## Outcome

- The round view remembers the contrast setting the pips were drawn with and redraws them when it changes. Test:
  `src/game/scenes/hud-pips-contrast.dom.test.ts`. Seen in a real game on the PC (headless screenshots).
