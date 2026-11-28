---
status: in-progress
added: 2026-11-13
---

# Ranged primary spam: 7 heroes cast one shot for 85-99% of casts

`pnpm ability:usage` flags Cyclonius wind-cone, Fiara fireball, Ishimi slime-blast, Lavax crimson-fire, Morblass icicles, Rokcore rock-pellet and Sindarosa fire-blast as overused: 25 to 58 casts a minute, 0.4 to 0.9 hits per cast, and the second slot barely used. Decide per hero whether the second ability deserves a stronger role (cooldown, damage, AI trigger) or the shooter a longer cooldown. Needs design approval for data changes; measure with ability:usage and balance:compare.

## Findings (2026-11-28, measure-and-record; no src/core, data, golden or baseline edit)

Run: `pnpm ability:usage` (arcade, 4 seeds x 66 pairings, scripted AI, SIM_VERSION 122). Raw output was kept in the builder worktree `.scratch/`; the table below is the measurement. Cap = 3000 ticks/min divided by the Arcade cooldown in ticks (`cooldownTicksFor`: fireball 26 and crimson-fire 18 are Arcade overrides in `src/core/sim/arcade-numbers.ts`, the rest are legacy `abilities-a.ts`).

| Hero (slot) | Ability | Cooldown ticks | Cap /min | Measured /min | Of cap | Hits/cast | Slot share | maxActive |
|---|---|---|---|---|---|---|---|---|
| cyclonius (1) | wind-cone | 20 | 150 | 73.4 | 49% | 0.40 | 92% | 4 |
| fiara (1) | fireball | 26 | 115 | 59.4 | 52% | 0.31 | 98% | 2 |
| ishimi (1) | slime-blast | 75 | 40 | 26.0 | 65% | 0.49 | 88% | 3 |
| lavax (0) | crimson-fire | 18 | 167 | 66.9 | 40% | 0.37 | 95% | 2 |
| morblass (1) | icicles | 15 | 200 | 85.4 | 43% | 0.37 | 94% | 3 |
| rokcore (1) | rock-pellet | 20 | 150 | 78.1 | 52% | 0.29 | 97% | 3 |
| sindarosa (0) | fire-blast | 30 | 100 | 44.4 | 44% | 0.33 | 90% | 2 |

Reference (same run): melee and omni slots of non-flagged heroes cast 3 to 20 /min (curomo ice-shock 19.6, treenoc branches 19.4, wispera steal-health 20.1), 0.92 to 0.97 hits per cast.
The slot-0 utility moves of the flagged heroes are the "barely used second slot": fiara fire-heal 1.0/min (2%), rokcore rock-armour 2.4 (3%), morblass ice-blast 5.8 (6%), lavax fire-dance 3.3 (5%), sindarosa translucent-flame 4.9 (10%), cyclonius tornado 6.1 (8%), ishimi circus-of-slime 3.6 (12%).

### Classification per hero

Measurement-backed:
- All 7 cast at 40 to 65% of the hard cooldown cap, so the cooldown is the pacing; the AI presses whenever it can (the remainder is lost to dash, guard, stun and the `maxActive` cap). Share is 88 to 98% in every case.
- Hits/cast 0.29 to 0.49 means 5 in 10 shots are wasted. Wasted shots are free: no cost, no energy, and a short cooldown.

Code reading (not separately measured):
- AI choice, slot 1 shooters (cyclonius, fiara, ishimi, morblass, rokcore): `AttackAgent.observe` (`src/core/agents/scripted-ai/attack.ts`) presses the secondary whenever it is ready and `secondaryPrecondition` passes; for a `range` ability that function returns `true` unconditionally (legacy `doSecondaryAttackIfNecessary`), so there is no line-up check at all. This is the main AI cause of the low hit rate.
- AI choice, slot 0 shooters (lavax, sindarosa): the primary needs `isInRangeAxis` (lined up), yet hits/cast is still 0.33 to 0.37, so line-up alone does not make the shot land (foe dodges, guards, clashes with its own shots; Arcade defence in `arcade-ai.ts`).
- Utility slots are low because `arcade-kit.ts` gates heal below 55% HP and hide at 200 px, and the other buffs have no AI trigger beyond the legacy one. Cooldown data for them is long (fire-heal, adrenaline) so a low rate is partly expected.
- Cooldown/data: icicles (15 ticks, 200/min cap) and crimson-fire (18 ticks) are the shortest; legacy 300 to 400 ms pellets that were fine in Classic are a stream in Arcade. Damage per hit is low (icicles 10, wind-cone 13, fireball 15 base), so the data is balanced for spam: damage/min is not outsized (damage totals 12k to 26k are in the same band as melee heroes at 18k to 28k).
- Expected for a ranged hero: a high cast rate with a low-damage projectile is the design. Only the gap between slots (the ignored second slot) is a defect.

### Ranked proposal (estimates; none applied)

1. AI: gate a slot-1 `range` secondary on a line-up (`isInRangeAxis`, as the primary does), or a minimum spacing between presses. Estimate: casts/min fall 20 to 35% for 5 heroes, hits/cast rise toward 0.5 to 0.6, damage nearly flat. Touches `src/core/agents/scripted-ai`; scripted-AI output changes the AI-driven goldens and balance baselines, so SIM_VERSION bump needed (estimate, the AI is hashed in match goldens); no data change; no design approval needed. Low risk, highest yield.
2. AI: give the utility slot a trigger (fiara fire-heal at low HP while out of shot lanes, rokcore rock-armour when a shot is inbound within ARCADE_AI_LOOKAHEAD, lavax fire-dance and sindarosa translucent-flame at mid range). Estimate: slot 0 share rises from 2 to 10% to about 20 to 30%. AI only, SIM_VERSION bump (estimate, same as 1); can ship with 1 as one bump.
3. Data: lengthen the shortest Arcade cooldowns (icicles 15 to 20, crimson-fire 18 to 24, rock-pellet 20 to 24 ticks; ARCADE_COOLDOWN_TICKS only, Classic untouched). Estimate: those 3 heroes fall 15 to 25% in casts/min. Needs design approval, SIM_VERSION bump (arcade-numbers.ts is sim data), balance:record, goldens re-record. Beware the documented clash note: crimson-fire vs rock-pellet and fireball vs fire-blast must stay off a shared cadence (18/26/30/20 now), or the stalemates return.
4. Data: raise damage and lower count (fewer, stronger shots) as a follow-up only if 1 to 3 leave hits/cast under 0.4; not recommended first.

Verify after any step: `pnpm ability:usage` (target: no `overused`, hits/cast above 0.5), `pnpm balance:compare`, round-robin `pnpm sim:match --tournament --json` for stalemates. Do not run alongside the sim builder that currently holds src/core.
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
