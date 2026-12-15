---
status: done
added: 2026-12-15
sim: no
priority: medium
Owner-gated: no
---

# Assist variant data table (S2)

Plan: FUN-DESIGN 2.31b (parent idea `mvc-variable-assist`). Hash-neutral, no SIM_VERSION bump.

Add `ASSIST_VARIANTS` (aim, 2-3 rows per hero), `ASSIST_ENTRY_TICKS` 12, `ASSIST_OFFSET_PX` 96, `ASSIST_AI_RANGE_PX`, and `assistRowFor(hero, variant = 0)`.

files: `src/core/data/arcade-assist.ts`, `src/core/sim/systems/arcade/assist.ts` (+ tests).
acceptance: alpha row equals the old `ASSIST_TABLE` row; 2-3 variants per hero; gamma only with a projectile slot; kind derived from the cast path matches; integers. Nothing imported by the step, so no bump.
