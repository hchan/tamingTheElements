---
status: done
priority: medium
added: 2026-12-10
---

# Cyclonius Dust Devil, dark slice

Dust Devil behind `DUST_DEVIL_ENABLED = false` (src/core/data/arcade-traps.ts), logic in src/core/sim/systems/arcade/trap-devil.ts, flag passed as an optional trailing argument to `castTrap`, `stepTraps` and `devilBlocks` (called from the projectile pass). Flag on: Cyclonius's Gust drifts 2 px per axis at the foe with a 1 px sway that flips every 16 ticks, shoves a touching unguarded foe (light knockback, no damage) every 40 ticks after arming, lives 200 ticks, and dies (`TrapReason.broken`, hp kept as `-hp` in `armAt`) after 10 damage from foe shots; melee hits do not hurt it yet. Flag off: state hash unchanged, no SIM_VERSION bump. Tests: src/core/sim/systems/arcade/trap-devil.test.ts. Parent: [signature-slot3-cyclonius](../brainstorm/signature-slot3-cyclonius.md).
