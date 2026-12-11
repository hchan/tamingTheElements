---
status: done
added: 2026-12-10
priority: medium
---

# Echo Resonance Chime, dark slice

Done twin of the sim slice of [signature-slot3-echo](../brainstorm/signature-slot3-echo.md) (parent stays open for the enable step).

Added behind `RESONANCE_CHIME_ENABLED = false` (default off; goldens and SIM_VERSION unchanged): Echo's Gust (`TrapKind.gust`) rings twice. Ring 1 (touch or timeout with a foe in the trigger box) deals 14 (`TRAP_CHIME_DEF` 0x106, guardable); the slot becomes stage 2 (`armAt` -1, `endAt` +50 ticks) and rings again over a 1.5x square for 14 more unless the foe left, guards or is invulnerable. Life 150, cooldown 500. Flag is the new last optional arg of `castTrap` and `stepTraps`. Tests: `src/core/sim/systems/arcade/trap-chime.test.ts`.
