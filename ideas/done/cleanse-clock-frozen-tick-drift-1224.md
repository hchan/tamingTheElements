---
status: done
added: 2026-12-24
priority: medium
sim: no
size: S
---

# cleanse-clock-frozen-tick-drift-1224

Goal: with magic off, the Cleanse box can say "cooling" after the spell is ready. `feedCleanse` stamps the cast with `view.tick`
(the world tick), but `CleanseClock.leftIn` is read with the action bar's game tick, which stands still during hit-stop, super
freezes and KO slow motion. The box therefore runs long by every frozen tick before the cast (measured: a 60-tick freeze leaves
view tick 201, game tick 141).

The magic-on path already stamps the game clock (`RenderView.magicCleanse.gameTick`, magic-bar-locks-1224, which left magic
off unchanged on purpose).

Files: src/core/sim/view.ts, src/game/hud/cleanse-clock.ts

Test: cast after a freeze with magic off; the clock reads ready on the same tick as the sim's `cleanseReadyAt`.

Acceptance: hashes unchanged.

## Outcome

Confirmed against the real sim: after a 60-tick freeze before the cast the box showed 560 ticks left where the sim had 499. Both
paths (magic on and off) were also one tick late, because the cast was stamped after the game clock had advanced.
`CleanseClock` now reads the sim's own ready tick (`RenderView.gameClock.cleanseReadyAt`); the events only give the sweep length.
The box is ready on the tick the sim accepts the next cast. `cleanse-clock-magic.test.ts` expectations moved by that one tick.
No sim state, behaviour or SIM_VERSION change.

Tests: `src/game/hud/cleanse-clock-frozen.test.ts`, `src/game/hud/cleanse-clock-magic.test.ts`.
