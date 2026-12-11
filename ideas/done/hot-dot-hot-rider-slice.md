---
status: done
priority: low
added: 2026-12-08
---

# HoT rider slice (hot-dot-hot-rider-slice)

Parent: [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Added a mending (HoT) rider row for the sustain melee `steal-health` in OT_RIDERS, gated by `HOT_ENABLED` (default false) via `riderTable(bleedOn, staticOn, hotOn)`, so goldens and balance stay +0.0pp and no SIM_VERSION bump is needed. A heal-kind rider lands on the attacker (`otRiders`), debuff kinds on the victim. Mending heals clamped to maxHp; HUD word MEND already exists. Tests: `src/core/sim/systems/arcade/ot-hot.test.ts` (flag-on with injected table, flag-off no change, mutation-proofed).
