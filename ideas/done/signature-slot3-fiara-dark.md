---
status: done
priority: medium
added: 2026-12-10
---

# Fiara Ember Flutter, dark slice

Fiara's Ember Moth behind `EMBER_FLUTTER_ENABLED = false` (src/core/data/arcade-traps.ts), logic in src/core/sim/systems/arcade/trap-flutter.ts, flag passed as an optional trailing argument to `castTrap` and `stepTraps` (and `flutterPops`, called from the projectile pass). Flag on: Fiara's Fire Bomb (kind unchanged, separate from the withSummons `TrapKind.moth`) flutters 3 px per axis at the foe, bursts for 20 damage in a 56 px square on contact (`overlap`) or 200 ticks after arming (`timeout`); a foe shot that overlaps it pops it early (`broken`, half burst: 10 damage in a 28 px square) and is removed. Cooldown 500. Flag off: state hash unchanged, no SIM_VERSION bump. Not built: the 5 hp tithe, water dousing. Tests: src/core/sim/systems/arcade/trap-flutter.test.ts. Parent: [signature-slot3-fiara](../brainstorm/signature-slot3-fiara.md).
