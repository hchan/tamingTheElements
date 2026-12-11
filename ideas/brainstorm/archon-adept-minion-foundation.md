---
status: idea
added: 2026-11-30
sim: yes
size: S
priority: medium
---

# Minion foundation (split from archon-adept-summons slice A)

One `minion` trap-table kind with a `chase` flag, per-kind life and cooldown tables, summoner HP tithe as upkeep; no per-hero rows. Files: `src/core/data/arcade-traps.ts`, `src/core/sim/systems/arcade/trap.ts` (split a `trap-minion.ts`), `state.ts`. Needs a SIM_VERSION bump and golden re-record with a stated reason. Shares the sim slot with `signature-slot3-*` and `summon-temporary-minions`; do as one chain. Opus plans first. Design: `docs/design/action-bar-kits.md:57-66`.
