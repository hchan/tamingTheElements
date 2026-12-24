---
status: idea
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
