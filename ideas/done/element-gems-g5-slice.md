---
status: done
sim: yes
added: 2026-11-28
priority: medium
---

# Element gems g5: AI, Guide text, enable

Design: [docs/design/element-gems.md](../../docs/design/element-gems.md). Do not re-decide; tune estimates with `balance:compare`.

AI gem walk rule (matching element, no threat in reach, gem not behind foe), Guide text, flip `GEMS_ON` to true, re-record goldens and baselines with a stated reason, balance check.

Sim-blocked: yes
Size: M. Depends on: G1 to G4

## Done (element-gems-g5-slice)

AI gem walk (src/core/agents/scripted-ai/arcade-gems.ts, fed by ArcadeView.gems, absent with the gem block off so goldens do not move and SIM_VERSION is unchanged) and Guide gem text (guide-data.ts, guide.ts, platform/gem-guide-info.ts, hidden until GEM_GUIDE_LIVE).

## Remaining

- Flip GEMS_ON (core data/gems.ts, game/app/gem-powerups.ts) and GEM_GUIDE_LIVE together; re-record goldens and baselines (SIM_VERSION: highest on main + 1); run balance:compare.
- Tune GEM_AI_THREAT_PX and the walk with balance:compare once gems are on.
