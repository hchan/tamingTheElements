---
status: done
priority: low
added: 2026-12-08
---

# projectile-falloff-table-dark

Slice C of [archon-special-piece-behaviours](../brainstorm/archon-special-piece-behaviours.md): Fire Blast's distance falloff generalised into a per-slug table (`PROJECTILE_FALLOFF` in `src/core/sim/arcade-numbers.ts`, one example entry `icicles`) behind `PROJECTILE_FALLOFF_ENABLED = false`. `falloffPm(spec, age)` is general; `fireBlastFadePm` wraps it with identical numbers. `tableFalloffStep` in `src/core/sim/systems/projectile.ts` applies it in Arcade only when the flag (a `projectileSystem` parameter) is on. Tests: `src/core/sim/systems/projectile-falloff.test.ts`. No SIM_VERSION bump (dark).
