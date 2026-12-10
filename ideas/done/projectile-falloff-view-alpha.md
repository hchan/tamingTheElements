---
status: done
priority: low
added: 2026-12-10
---

# projectile-falloff-view-alpha

Slice C of [archon-special-piece-behaviours](../brainstorm/archon-special-piece-behaviours.md), view step after [projectile-falloff-table-dark](projectile-falloff-table-dark.md). `falloffAlphaPm(hp, base, spec)` in `src/core/sim/arcade-numbers.ts` maps the hp share (spec floor..1000) onto the alpha floor..1000, like `fireBlastAlphaPm`. `createRenderView(world, falloffOn = PROJECTILE_FALLOFF_ENABLED)` in `src/core/sim/view.ts` sets `alphaPm` for Arcade projectiles whose ability slug is in `PROJECTILE_FALLOFF` while the flag is on; otherwise 1000. View only: no state change, no SIM_VERSION bump, goldens unchanged. Tests: `src/core/sim/view.test.ts`.
