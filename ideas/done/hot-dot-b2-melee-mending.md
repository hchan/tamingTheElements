---
status: done
added: 2026-12-15
priority: medium
---

# hot-dot-b2-melee-mending

Slice B2 of [hot-dot-abilities](../brainstorm/hot-dot-abilities.md): mending riders on the melee moves kelp-lash, strangling-branches and tentacle-lash behind `MELEE_HOT_ENABLED` (default false). Rows sit in OT_RIDERS; `riderTable` drops them unless its 4th argument is true. With the flag off the live table is unchanged, so goldens, baselines and hashes stay put and SIM_VERSION is not bumped. Tests: `src/core/sim/systems/arcade/ot-melee-hot.test.ts`. Going live belongs to a later measure (M1 arm H) and flip (F1).
