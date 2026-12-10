---
status: done
priority: low
added: 2026-12-08
---

# Pax Grave Tusks, dark slice

Grave Tusks behind `GRAVE_TUSKS_ENABLED = false` (src/core/data/arcade-traps.ts), `TRAP_TUSK_DEF` 0x104 in arcade/hit.ts, flag passed as an optional argument to `castTrap` and `stepTraps`. Flag off: state hash unchanged. Tests: src/core/sim/systems/arcade/trap-tusks.test.ts. Parent: [signature-slot3-pax](../brainstorm/signature-slot3-pax.md).
