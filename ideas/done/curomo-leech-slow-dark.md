---
status: done
priority: low
added: 2026-12-10
---

# Brine Leech 30% slow, dark slice

While a Brine Leech is latched on a hero, `trapSlowPm` (`src/core/sim/systems/arcade/stun.ts`) returns the new `LEECH_SLOW_PM = 700` (a 30% slow) instead of the Puddle's `TRAP_PUDDLE_SLOW_PM` (500), only when `BRINE_LEECH_ENABLED` is on (new optional `leech` parameter, default the flag). Latched = a Puddle trap of the other team with `armAt < 0` owned by Curomo; integer maths, a 4-entry table scan only while a slow runs. Flag off: byte-identical, no SIM_VERSION bump, goldens unchanged (full `src/core` project: 250 files pass). Test in `trap-leech.test.ts` fails with the change reverted (`expected 500 to be 700`). Left: view, flag on with SIM_VERSION bump. Parent: [signature-slot3-curomo](../brainstorm/signature-slot3-curomo.md).
