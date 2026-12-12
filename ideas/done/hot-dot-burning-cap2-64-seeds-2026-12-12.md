---
status: done
added: 2026-12-12
priority: low
sim: no
size: S
---

# Burning 1 dmg / cap 2: 2v2 at 64 seeds, 1v1 at 16 seeds (measurement only)

Feeds [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Follows `ideas/done/hot-dot-2v2-64-seeds-2026-12-12.md` (cap 3: lavax +5.1, NO-GO by 0.1 pp). No src/core, tools, golden or baseline change; flags stay off.

## Method (measurement)

Tree: main at 078f5c676 (same tree as the cap 3 run, so its OFF arm files were reused: the sim is deterministic). Arcade, full roster (24 heroes), scripted agents. 2v2: 64 seeds as seed sets 1 to 4 of 16, 17664 matches per arm. 1v1: 16 seeds, 4416 matches per arm. Command per set: `tsx .scratch/run.ts --tournament --ruleset arcade --team-size N --seeds 16 --seed S --roster full --json`. The scratch wrapper (not committed) set `DEFAULT_SIM_FLAGS.withOverTime = true`, `OT_SPECS[0].amount = 1`, `maxStacks = 2` in memory for the ON arm only. Under `cpu-slot`, four processes at a time. Win rate = score / games pooled.

## Results, 2v2 (64 seeds)

Heroes at 3 pp or more (none at 5 pp):

| race | off | on | delta |
|---|---|---|---|
| vortigal | 49.8 | 46.4 | -3.4 |
| lavax | 48.0 | 51.2 | +3.3 |
| ouroth | 50.9 | 53.9 | +3.0 |

Max delta 3.4 pp (cap 3 was 5.1). Spread: off 43.3 (cyclonius) to 57.7 (wispera) = 14.4; on 41.6 (cyclonius) to 56.0 (wispera) = 14.4. Stalemates off 1 / on 2, timeouts 0 / 0, mean ticks 8188 / 8172.

## Results, 1v1 (16 seeds)

| race | off | on | delta |
|---|---|---|---|
| curomo | 50.3 | 46.2 | -4.1 |
| lavax | 54.9 | 58.4 | +3.5 |
| ouroth | 54.3 | 57.6 | +3.3 |
| ishimi | 52.7 | 56.0 | +3.3 |
| sindarosa | 55.0 | 58.0 | +3.0 |
| hyalia | 54.1 | 57.1 | +3.0 |
| echo | 48.4 | 45.4 | -3.0 |

Max delta 4.1 pp. Spread: off 41.3 (treenoc) to 57.9 (morblass) = 16.6; on 41.0 (abyssor) to 58.4 (lavax) = 17.4. Stalemates 2 / 2, timeouts 0 / 0, mean ticks 5429 / 5402.

## Verdict

GO by the 5 pp rule in both 2v2 (max 3.4) and 1v1 (max 4.1, 16 seeds so noise is about 3 pp, estimate). Burning 1 dmg with stack cap 2 is the candidate setting. Enabling it is a src/core data and flag change that needs golden and baseline re-records: owner/coordinator call. No stalemate or timeout rise.
