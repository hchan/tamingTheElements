---
status: done
added: 2026-12-10
priority: medium
---

# Morblass Rime Urchin, dark slice

Done twin of the sim slice of [signature-slot3-morblass](../brainstorm/signature-slot3-morblass.md) (parent stays open for the enable step).

Added behind `RIME_URCHIN_ENABLED = false` (default off; goldens and SIM_VERSION unchanged), copying the Bloat Slime pattern: Morblass plants a Spike variant,
life 160, cooldown 550, damage 12 without `TRAP_HIT_FLOOR`, plain 36-tick hit-stun (`TRAP_URCHIN_DEF`, guardable), and a fire hit douses it instantly.
Flag is an optional trailing arg of `castTrap`, `stepTraps` and `douseTraps`. Tests: `src/core/sim/systems/arcade/trap-urchin.test.ts`.
