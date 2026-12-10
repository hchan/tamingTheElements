---
status: done
priority: low
added: 2026-12-08
---

# Sindarosa Ashen Maw, dark slice

Ashen Maw behind `ASH_MAW_ENABLED = false` (src/core/data/arcade-traps.ts). Flag on, Sindarosa plants a Spike (TrapKind unchanged, no hit.ts change: the Spike hit def is reused) that deals 18, roots 60 ticks (Snag root fields) and applies burning (`applyOt`, needs withOverTime); cooldown 550, life 160. Flag passed as an optional argument to `castTrap` and `stepTraps`. Flag off: state hash unchanged. Tests: src/core/sim/systems/arcade/trap-maw.test.ts. Parent: [signature-slot3-sindarosa](../brainstorm/signature-slot3-sindarosa.md).
