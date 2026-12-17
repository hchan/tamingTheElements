---
status: done
priority: low
added: 2026-12-08
---

# Light cycle damage, built dark

Slice B of [archon-light-dark-cycle](../in-progress/archon-light-dark-cycle.md): `src/core/sim/systems/arcade/light-cycle.ts` has `LIGHT_CYCLE_ENABLED = false`, a pure `lightPhaseAt(gameTick)` (1500 ticks per half cycle, day first) and a +10% (estimate) damage modifier for fire and air by day, water and void by night, applied in `hit.ts` after `weatherDamage` (identity while the flag is off). Turning it on needs a SIM_VERSION bump, golden and baseline re-record, and `balance:compare`.
