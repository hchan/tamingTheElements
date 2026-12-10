---
status: done
priority: low
added: 2026-12-08
---

# Curomo Brine Leech, dark slice

Brine Leech behind `BRINE_LEECH_ENABLED = false` (src/core/data/arcade-traps.ts). Flag passed as optional argument to `castTrap` and `stepTraps` (src/core/sim/systems/arcade/trap.ts); no TrapKind, stride or SimState change: the leech is Curomo's Puddle, latched state is `armAt = -1` with `endAt` the latch end. Flag on: steps toward the foe at 70% owner speed, latches on overlap (not through guard), drips 1 hp per 10 ticks (12 drips max), slow is the Puddle's 50% (the 30% slow needs a stun.ts change), ends on host hit, Cleanse, fire (douseTraps) or after 250 ticks; cooldown 600. Not done: 5 hp tithe, Dash breaking the latch. Tests: src/core/sim/systems/arcade/trap-leech.test.ts. Parent: [signature-slot3-curomo](../brainstorm/signature-slot3-curomo.md).
