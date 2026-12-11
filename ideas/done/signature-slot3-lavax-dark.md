---
status: done
priority: low
added: 2026-12-08
---

# Lavax Lava Crack, dark slice

Lava Crack behind `LAVA_CRACK_ENABLED = false` (src/core/data/arcade-traps.ts). Flag on, Lavax's Fire Bomb (TrapKind unchanged, trap stride unchanged, no hit.ts change) arms 30 ticks, erupts (22 damage, 112 px, burning via `applyOt`, needs withOverTime) and on trigger leaves a pool for 100 ticks in the same table slot (fireBomb entry with armAt -1): 1 damage per 10 ticks to a foe standing in it, skipped while guarding or invulnerable, never below 1 hp; cooldown 600, life 120, cap 1. Flag passed as an optional argument to `castTrap` and `stepTraps`. Flag off: state hash unchanged. Tests: src/core/sim/systems/arcade/trap-lava.test.ts. Parent: [signature-slot3-lavax](../brainstorm/signature-slot3-lavax.md).
