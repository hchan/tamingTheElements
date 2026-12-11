---
status: done
priority: low
added: 2026-12-08
---

# Ishimi Bloat Slime, dark slice

Bloat Slime behind `BLOAT_SLIME_ENABLED = false` (src/core/data/arcade-traps.ts; estimates: life 250, cooldown 500, slow 50% for 120 ticks, linger 60 ticks, splash 112 px). Flag on, Ishimi's Puddle (TrapKind.puddle unchanged, no new stride or SimState field) bursts on touch: a foe in the splash square is slowed 120 ticks and the slot becomes a sticky floor (armAt -1) that keeps a foe standing in it slowed for 60 ticks. Flag passed as an optional trailing arg to `castTrap` and `stepTraps`. Flag off: state hash identical to the no-flag run. Tests: src/core/sim/systems/arcade/trap-slime.test.ts. Parent: [signature-slot3-ishimi](../brainstorm/signature-slot3-ishimi.md).
