# Balance report, all 24 heroes (measurement only)

Everything below is a **measurement**, not an estimate and not a retune. No `src/core`, golden or baseline file changed.
Idea: [balance-report-24-heroes-after-roster24](../ideas/done/balance-report-24-heroes-after-roster24.md).

- Build: main `68570fb3e`, `SIM_VERSION` 122 at measurement time (a snapshot; the current value is in `src/core/version.ts`, so the numbers below are not re-measured).
- Command (one run per cell, through `tools/ci/cpu-slot.ts`):
  `tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level {3,5} --seeds 8 --seed 41`
- `--roster full` = all 24 non-void heroes (hidden ones included), 276 pairings x 8 seeds = 2208 matches per cell, sides swapped on odd seeds.
  Per hero n = 23 x 8 = 184 games, so SE is about 3.7 pp (the 45-55 % band is only about 1.4 SE wide: expect noise outliers).
- Normal = `--ai-level 3`, Hard = `--ai-level 5`. 2v2 uses the tournament's fixed partner per race.
- Draws (stalemates): 1v1 Normal 2, 2v2 Normal 0, 1v1 Hard 6, 2v2 Hard 10.
- Raw JSON is not committed (about 250-320 KB each); the run is deterministic for the seed, about 5-8 min per cell.

## Win rate per hero (%, draws count half)

| Hero | 1v1 Normal | 2v2 Normal | 1v1 Hard | 2v2 Hard |
|---|---|---|---|---|
| kindrel | 59.8 | 62.0 | 52.7 | 77.2 |
| ouroth | 53.8 | 54.9 | 72.3 | 45.1 |
| wispera | 53.8 | 53.3 | 81.0 | 62.0 |
| echo | 53.3 | 45.7 | 76.6 | 61.4 |
| abyssor | 52.7 | 63.0 | 68.5 | 25.5 |
| hyalia | 52.7 | 52.7 | 17.1 | 29.9 |
| brazgor | 52.2 | 52.7 | 82.1 | 63.0 |
| sindarosa | 51.6 | 44.6 | 21.7 | 31.5 |
| umbrel | 51.1 | 48.4 | 40.8 | 62.0 |
| vortigal | 51.1 | 46.2 | 64.9 | 71.7 |
| cyclonius | 50.0 | 49.5 | 20.1 | 42.4 |
| glimmaw | 50.0 | 56.0 | 44.6 | 33.7 |
| rokcore | 50.0 | 54.9 | 33.7 | 40.8 |
| zephra | 50.0 | 48.9 | 18.8 | 55.4 |
| curomo | 49.5 | 59.2 | 73.4 | 79.9 |
| morblass | 49.5 | 36.4 | 39.1 | 35.3 |
| nykra | 48.4 | 56.0 | 58.4 | 37.5 |
| durrok | 47.3 | 38.6 | 59.2 | 31.5 |
| ishimi | 47.3 | 40.8 | 32.1 | 62.5 |
| lavax | 46.2 | 46.7 | 32.6 | 28.8 |
| fiara | 45.1 | 53.3 | 34.2 | 28.8 |
| pax | 45.1 | 45.1 | 83.2 | 59.8 |
| quarrak | 45.1 | 46.2 | 21.2 | 54.3 |
| treenoc | 44.6 | 45.1 | 71.7 | 79.9 |

## Outliers outside 45-55 %

- 1v1 Normal: kindrel 59.8, treenoc 44.6.
- 2v2 Normal: high abyssor 63.0, kindrel 62.0, curomo 59.2, glimmaw 56.0, nykra 56.0; low sindarosa 44.6, ishimi 40.8, durrok 38.6, morblass 36.4.
- 1v1 Hard: 23 of 24 heroes outside (hyalia 17.1 to pax 83.2).
- 2v2 Hard: 22 of 24 outside (abyssor 25.5 to curomo and treenoc 79.9).
- Every Normal hero is inside the standing bounds (1v1 .40-.60, 2v2 .35-.65, BALANCE.md round R5); only Hard is clearly wide.
  Hard 1v1 and Normal 1v1 orders differ a lot (for example hyalia 52.7 vs 17.1, pax 45.1 vs 83.2), so Hard is a separate tuning surface.

## Top 5 matchup extremes

With 8 seeds many pairings saturate at 0 or 100 % (111 of 276 in 1v1 Normal, 45 in 2v2 Normal, 139 and 64 on Hard), so these are ties;
the first five by distance from 50 %, in runner order:

- 1v1 Normal: curomo beats echo, fiara, lavax and morblass 8-0; pax beats curomo 8-0.
- 2v2 Normal: curomo beats fiara, nykra and hyalia 8-0; echo beats cyclonius 8-0 and fiara 8-0.
- 1v1 Hard: curomo beats cyclonius, fiara, ishimi, lavax and morblass 8-0.
- 2v2 Hard: curomo beats cyclonius, fiara, lavax, hyalia and glimmaw 8-0.

Curomo is in the extremes of every cell. Resolving the ties needs more seeds (16+, SE about 2.6 pp per hero).

## Limits

One seed set (41), 8 seeds, one run per cell; no hold-out set and no `balance:compare` (it covers the baseline roster only).
Follow-ups: one idea per outlier hero, `ideas/done/balance-24-report-<hero>.md` (all done), plus `ideas/done/balance-24-report-hard-ai-spread.md`.
