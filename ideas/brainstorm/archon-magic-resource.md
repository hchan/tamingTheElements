---
status: idea
added: 2026-11-12
sim: yes (new state field, SIM_VERSION bump) | size: big | blocked-by: none (design decided 2026-12-14, owner delegated design decisions, see docs/design/archon-magic.md)
priority: medium
---

# Magic resource separate from meter

Source of the idea: Archon II. A slow-regenerating magic pool for spells (heal, freeze, unfreeze, remove) distinct from the super meter. Spend it on utility so the super stays a payoff.

Progress: slice M1 (data + pure math) has landed: `src/core/data/arcade-magic.ts`, `src/core/sim/systems/arcade/magic-math.ts` (archon-magic-data-math).

M2a: built on branch worktree-agent-a7cd0ec64d1f22299 (SIM_VERSION 168): dark `withMagic` flag, `ArcadeT.magic` (ARCADE_T 27), Arcade goldens re-recorded with inputs and events unchanged. M2b built (regen + reset, `systems/arcade/magic.ts`, slice M2b built). M3 (spend gates) built (slice M3 built): self and partner Cleanse, Ember/Gale/Stoneskin and bench Heal pay via `trySpell` under `withMagic`; water's elemental stays free until M4. M4 (Freeze) built (slice M4 built): `systems/arcade/spell-freeze.ts`, water + `withMagic` casts Freeze in `elemental.ts` (2000 orbs-worth, lock 500, 40-tick root written like `snagHit`; refusals spend nothing). M5 (Remove) built (slice M5 built): `systems/arcade/spell-remove.ts`, void + `withMagic` casts Remove in `elemental.ts` (1000, lock 100, nearest foe trap entry within REMOVE_RANGE Manhattan, ties to the lowest index; refusal spends nothing, press kept). Next: M7.
