---
status: done
priority: medium
added: 2026-12-10
---

# Treenoc Gnarlroot, dark slice

Treenoc's slot-3 Gnarlroot behind `GNARLROOT_ENABLED = false` (src/core/data/arcade-traps.ts), logic in src/core/sim/systems/arcade/trap-gnarl.ts, flag passed as an optional trailing argument to `castTrap`, `stepTraps` and `douseTraps`. Flag on: Treenoc's Spike (kind unchanged) never moves; from arming it whips a foe in a 140 px square every 50 ticks (8 damage, hit def TRAP_URCHIN_DEF, light knockback), and from the second whip on also roots it (Snag root, Cleanse frees it). A fire hit cuts its life to 40 ticks (ends `timeout`). Life 300 after arming, cooldown 700, team cap 2. Flag off: state hash unchanged, no SIM_VERSION bump. Not built: true "lingers" memory (root keys on whip count since arming), view painter, AI rule, Help text, balance pass, flag flip. Tests: src/core/sim/systems/arcade/trap-gnarl.test.ts. Parent: [signature-slot3-treenoc](../brainstorm/signature-slot3-treenoc.md).
