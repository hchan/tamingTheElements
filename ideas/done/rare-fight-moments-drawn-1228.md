---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: qa
---
# The rare fight moments are drawn, said and played as the fight holds them

## Goal

Make each moment the seeded random fights never reached happen on purpose in the drawn fight (guard break, patch heal,
blocked blast, Apocalypse, trap break-out, double knockout, a tied time out, weather called on a knockout tick, a super that
knocks out the last fighter, a tag on a knockout tick, status effects ending on the bench), add window resize, full screen, a
gamepad and settings changes to the random walk, and keep the permanent test under 20 s.

## Acceptance

- Every moment has a case that reaches it and holds the display, sounds and spoken lines against the sim.
- Every real fault found has a fix with a case that fails without it.

## Files

- `src/game/scenes/random-fight.dom.test.ts`
- `src/game/scenes/random-fight-testkit.ts`
- `src/game/scenes/random-fight-window-testkit.ts`
- `src/game/scenes/random-fight-moments-testkit.ts`
- `tests/repo/no-orphan-game-modules.test.ts`

## Outcome

Every moment in the goal has a case, and the random walk now resizes the window, goes full screen, plugs in, presses and unplugs
gamepads and changes Reduce motion, High contrast and damage numbers mid-fight. No fault found in the HUD or effects. Tests:
`src/game/scenes/random-fight.dom.test.ts` (one seed and the moments, 14 to 17 s measured at load 11 to 16 on a 14-core Mac).
42 more seeds (67 to 108, 6000 frames each) found nothing.

One fault is in `src/core`, which was off limits, and is held by an `it.fails` case: an untouched sudden death is decided by
rounding. `startRound` in `src/core/sim/systems/arcade/round.ts` floors each hero's life to 10% of its maximum, and `timeOver`
compares life per mille of the maximum, so Kindrel (58/588, 98) loses to Curomo (71/717, 99) with no damage dealt. The fix is
to score a sudden death against each hero's sudden start life, `max(1, floor(maxHp * SUDDEN_HP_PM / HP_PM))`, so that
untouched teams draw (a sim change: check `SIM_VERSION` and the goldens). Delete `.fails` with it.

Noted, not changed: the Apocalypse has no spoken line, so a screen reader user hears nothing of it.
