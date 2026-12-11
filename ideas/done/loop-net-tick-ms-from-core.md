---
status: done
sim: no
size: S
added: 2026-12-08
---

# loop-net-tick-ms-from-core

`STEP_MS` (src/game/loop/fixed-step-driver.ts) and `LINGER_TICK_MS` (src/game/net/linger.ts) repeat the sim tick length as a literal 20. Define both as `TICK_MS` imported from `@core/menu-index`, as bonus-stage-model.ts does, and pin the equality in online-consts.test.ts.
