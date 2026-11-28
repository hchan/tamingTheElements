---
status: done
added: 2026-11-12
---
# Why Cyclonius, Lavax and Rokcore are low in Arcade (analysis, SIM_VERSION 35)

Harness: `tools/sim/low-races/lowraces.mts` (`tsx tools/sim/low-races/lowraces.mts 24 3 ~/claudetmp/out.json`), 24 seeds, Normal, round robin.
Not run: `balance:compare`. Per-slot damage labels are approximate (verified for Lavax only); win rates, first-hit times, ability counts and the matrix are solid.

| Race | Win % | Notes |
|---|---|---|
| lavax | 41.3 | first own hit 4.4 s (fast races 1.7 s); deals 942, takes 661 yet loses 59%; 4 stalemate draws; 72% of damage from crimson-fire |
| cyclonius | 42.0 | first hit 3.8 s; deals 1061, takes 986; matchups 0 vs lavax and fiara, 100 vs treenoc |
| rokcore | 45.5 | deals 1110, takes 571 (best ratio) but lands the first hit only 33%; dashes 11.3x per match (others 4-8) |
| pax, treenoc | 56.3 | high end |

- Traps are not the cause (2 to 3% of their damage). No timeouts anywhere. Supers are fired 4.5-4.8x a match and AI uses each kit.
- The matchup matrix is almost all 0 or 100: pairings are decided by element/weather counters or AI personality, so small stat changes move little.
- Not read yet: `scripted-ai/arcade.ts` and `arcade-ai.ts` (is Rokcore's dashing and slow opening in the tactics layer?).

## Proposals (unapplied, untested, ranked)
1. First find what decides the 0/100 matchups (`sim:match --a lavax --b curomo --seeds 20`): element and weather counters vs AI personality.
2. Rokcore: AI attacks before dashing (est. +3 pp).
3. Lavax: `hpPm` 3500 to about 4000 (est. +3 pp; may cut stalemates).
4. Cyclonius: shorter time to first hit (tornado cooldown or first wind-cone), weakest-supported (est. +3 pp).
Any change bumps SIM_VERSION and re-records Arcade baselines with a stated reason.

## Findings (investigation WP, no sim or AI change; SIM_VERSION stays 35)

Harness: scratch scripts (12 seeds per pairing, Normal, sides alternate), variants set at runtime: `void` (both elements neutral), `flat` (all hpPm/damagePm = 4000/1000), forced personality, level.

**What decides the 0/100 matchups**
- The AI is deterministic and kit strength dominates: even with elements void and stats flat, 53 of 66 pairings are extreme (below 10% or above 90%). The per-race hp/damage fit cancels kit strength on average only; each pairing stays step-like.
- The element chart (1.25 each way = 1.5625x damage ratio, plus x1.2 weather) pushes more pairings to the ends: 42 of 66 extreme with elements vs 24 of 66 with void.
- Forced personality (Rushdown, Zoner, Turtle) and side swap do not move the 0% results: personality is not the cause.
- Lavax vs Morblass is 0% in every variant, including void + flat: Morblass icicles land 58 hits (599 dmg) a match, 31.5 projectile clashes a match, Lavax deals about 405 vs 932. Kit/clash issue, not stats or element.
- Cyclonius vs Lavax stays 0% under void + flat (kit). Rokcore vs Echo: flat stats give 100%, so the fitted stats (2470/690) combined with the element chart make it 0% (stat fit and element interplay).

**Tactics layer (arcade.ts, arcade-ai.ts)**
- Rokcore (12 seeds, all opponents): 11.0 dashes a match, but the tactics layer adds only about 1.0 (dodge 0.8, trap-avoid 0.1, rush 0.1). The rest come from the base ScriptedAI/kit, not from ArcadeTactics. First hit own 85 of 286 rounds (30%), after 3.2 s vs foe 2.0 s.
- Lavax: first cast 0.28 s, first own hit 4.4 s; Cyclonius first cast 0.29 s, first hit 4.1 s. They fire immediately, so the slow first hit is projectile travel, spacing and the foe dodge/guard plans, not hesitation in tactics (tactics dashes 1-3 a match).
- Result: no small, clearly-correct tactics fix found; nothing implemented. Remaining levers are balance (stats/kit), proposals 2 to 4 above, and the Lavax-vs-Morblass clash handling.

Helper scripts for the WP 39g findings are in `tools/sim/low-races/` (`h.mts` matchup harness, `mat.sh`, `agg.py`); they may still
read or write scratch paths under `~/claudetmp/`.

## Follow-up ideas
- Lavax vs Morblass is 0% even with neutral elements and flat stats (Morblass icicles: 58 hits and 31.5 projectile clashes a match): a kit/clash
  change (projectile clash rules or Lavax shot speed), not stats.
- Cyclonius vs Lavax is 0% with neutral elements: also kit.
- Rokcore vs Echo flips 100% to 0% between flat stats and real stats plus chart: re-fit Rokcore hp/damage with the chart in the loop.
- Rokcore's extra dashing is in the base `ScriptedAI`, not `arcade.ts`.

## Result: Lavax hpPm 3500 to 3900 (WP 39i, SIM_VERSION 36)

Lavax overall 40.5% to 44.7% (24 seeds, Normal); no race became extreme. Lavax vs Morblass is still 0%, so the clash/kit change for that pairing remains open. Arcade goldens and both Arcade baselines re-recorded (Lavax max HP changes every Arcade hash); Classic goldens changed only in the simVersion header.

## Result: Cyclonius, Rokcore, Lavax hpPm (SIM_VERSION 37)

24 seeds, Normal, `tools/sim/low-races/lowraces.mts`. Win % before (SIM 36) -> after, hpPm only (damagePm unchanged):

| Race | hpPm | Before | After |
|---|---|---|---|
| curomo | 5800 | 49.6 | 45.8 |
| cyclonius | 4800 -> 5000 | 41.7 | 47.7 |
| echo | 6200 | 50.0 | 47.3 |
| fiara | 5400 | 51.5 | 51.1 |
| ishimi | 6400 | 52.3 | 51.5 |
| lavax | 3900 -> 4000 | 44.7 | 45.1 |
| morblass | 3950 | 50.0 | 50.0 |
| pax | 5300 | 55.3 | 54.9 |
| rokcore | 2470 -> 2600 | 44.7 | 47.0 |
| sindarosa | 2620 | 45.8 | 46.6 |
| treenoc | 6500 | 54.9 | 54.9 |
| wispera | 7300 | 53.4 | 52.3 |

All races 45.1-54.9%. Stats are steep: a first try (Cyclonius 5300, Rokcore 2800, Lavax 3900) overshot (Cyclonius 54.9, Rokcore 52.7) and pushed Curomo to 45.1 and Lavax to 43.9, so Lavax got +100 to stay above 45. Lavax and Curomo sit close to the 45% line (24-seed noise is about 2 pp). Arcade goldens and both Arcade baselines re-recorded (max HP changes every Arcade hash); Classic goldens changed only in the simVersion header.

Closed as stale: SIM_VERSION 35 analysis, superseded by the SIM 108 low-band life retune (see docs/BALANCE.md) (triaged 2026-11-27)
