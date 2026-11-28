---
status: in-progress
added: 2026-11-13
---

# Ranged primary spam: 7 heroes cast one shot for 85-99% of casts

`pnpm ability:usage` flags Cyclonius wind-cone, Fiara fireball, Ishimi slime-blast, Lavax crimson-fire, Morblass icicles, Rokcore rock-pellet and Sindarosa fire-blast as overused: 25 to 58 casts a minute, 0.4 to 0.9 hits per cast, and the second slot barely used. Decide per hero whether the second ability deserves a stronger role (cooldown, damage, AI trigger) or the shooter a longer cooldown. Needs design approval for data changes; measure with ability:usage and balance:compare.

## Findings (2026-11-28, measurement only, no src/core change)

`pnpm ability:usage` (arcade, 4 seeds x 66 pairings, scripted AI), main 078ddd9c5:

| hero / ability | cooldown (Arcade ticks, 50 Hz) | casts/min | hit/cast | share of casts | note |
|---|---|---|---|---|---|
| morblass icicles | 15 (300 ms) | 85.4 | 0.37 | 94% | cap is 3000/15 = 200/min; AI casts ~43% of cap |
| rokcore rock-pellet | 20 | 78.1 | 0.29 | 97% | lowest hit rate; strongest-kit comment in arcade-numbers |
| cyclonius wind-cone | 20 | 73.4 | 0.40 | 92% | 57% uptime, damage 26.6k on 1809 hits |
| lavax crimson-fire | 18 (override of 20) | 66.9 | 0.37 | 95% | slot 1 fire-dance only 3.3/min |
| fiara fireball | 26 (override of 30) | 59.4 | 0.31 | 98% | fire-heal 1.0/min, 2% share |
| sindarosa fire-blast | 30 | 44.4 | 0.33 | 90% | translucent-flame 4.9/min |
| ishimi slime-blast | 75 (1500 ms) | 26.0 | 0.49 | 88% | circus-of-slime 3.6/min |

Observations:
- Spam is cooldown-bound and AI-driven: casts/min is 45-70% of the cooldown cap for the 20-30 tick shooters, but ishimi (75 ticks, cap 40/min) reaches 65% of cap too. The scripted AI fires whenever the slot is ready; the second slot is a buff/heal/utility whose AI trigger is conditional, so its share is low (2-12% for fiara, lavax, rokcore, ishimi, sindarosa, morblass).
- Low hit/cast (0.29-0.49) means most shots miss, so spam is cheap for the shooter and the cost is mostly projectile count; damage per cast is not the problem. Damage dealt is still large (12-26k over the sample), so a cooldown lengthening shifts win rates; every one of these heroes has a tuned Arcade life/damage fit in src/core/sim/arcade-numbers.ts (lines 36-46) that would need a re-fit.
- Overuse is flagged by share >85%, which is partly structural: these heroes have one ranged primary plus a buff/utility, so a high share is expected unless the AI uses the utility more. Two levers: (a) AI trigger for the second slot (tools/AI code, may not be sim data, check src/core/agents), (b) cooldown/damage data (sim data, SIM_VERSION bump, goldens and baselines re-recorded).
- Not every "overused" row is a problem: curomo/pax/treenoc/wispera melee heroes show 78-82% share and are "ok"; the verdict threshold treats ranged differently.

Recommendation: (a) is the low-risk first step (AI only, still touches determinism goldens only if AI is in goldens; check). (b) needs design approval per CLAUDE.md "design changes pre-approved" so it can proceed, but must be planned by Opus with golden/baseline impact and balance:compare before/after.

Follow-ups (max 2):
1. Opus planner: AI second-slot triggers for the 6 flagged heroes (files: src/core/agents/*, golden impact, balance:compare before/after).
2. Opus planner: per-hero cooldown/damage retune for morblass icicles (15 ticks) and rokcore rock-pellet (20 ticks, 0.29 hit/cast), the two highest-cadence cases, with arcade-numbers re-fit and SIM_VERSION bump.
