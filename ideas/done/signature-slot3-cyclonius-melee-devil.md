---
status: done
priority: low
added: 2026-12-08
---

# Cyclonius Dust Devil: melee hurts the devil

`devilMeleeHit` (src/core/sim/systems/arcade/trap-devil.ts), called from the melee update in Arcade: a melee box touching an armed enemy devil takes the melee's current damage off the devil's hp, ending it (`broken`) at 0. The melee stays alive; each melee entity hurts a devil once (first hit tick kept in the entity's `rollMark`). Dark behind `DUST_DEVIL_ENABLED`; no SIM_VERSION bump.
