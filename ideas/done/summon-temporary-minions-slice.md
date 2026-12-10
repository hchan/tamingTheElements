---
status: done
priority: low
added: 2026-12-08
---

# Summon temporary minions: first slice

Goal: sim data and pure helpers for temporary minions (cap, life span, hp, damage, upkeep, expiry tick) with tests, flag off, no sim state or golden change. Parent: ideas/brainstorm/summon-temporary-minions.md.

Done: `src/core/data/arcade-minions.ts` (cap, life, hp, damage, cost, upkeep, pure helpers) plus tests. SIM_VERSION unchanged (no state touched).

## Remaining
- Minion entity kind in SimState (owner, expiry tick, hp), `Cmd` / ability to summon, flag `rulesetArcade` gating.
- Expiry and upkeep systems, AI targeting, Snag and area-hit interaction, event kind (update docs/ARCHITECTURE.md range), SIM_VERSION bump and goldens.
- Baked art, HUD.
