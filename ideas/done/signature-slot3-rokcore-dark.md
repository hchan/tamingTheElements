---
status: done
priority: medium
added: 2026-12-10
---

# Rokcore Stone Shell, dark slice

Stone Shell behind `STONE_SHELL_ENABLED = false` (src/core/data/arcade-traps.ts), logic in src/core/sim/systems/arcade/trap-shell.ts, flag passed as an optional trailing argument to `castTrap`, `stepTraps` and `shellBlocks` (called from the projectile pass). Flag on: Rokcore's Spike follows its owner, ends foe shots that overlap it, deals no damage and breaks at 40 blocked damage (`TrapReason.broken`; hp kept as `-hp` in the slot's `armAt`, no new state fields). Flag off: state hash unchanged, no SIM_VERSION bump. Tests: src/core/sim/systems/arcade/trap-shell.test.ts. Parent: [signature-slot3-rokcore](../brainstorm/signature-slot3-rokcore.md).
