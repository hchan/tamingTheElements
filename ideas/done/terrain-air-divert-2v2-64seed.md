---
status: done
priority: low
added: 2026-12-11
parent: archon-terrain-rules
---

# 64-seed 2v2 measurement of the dark air-divert flag (measure only, no flip)

`TERRAIN_AIR_DIVERT_ENABLED` (src/core/sim/systems/arcade/terrain.ts:121) measured on/off with
`tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 64` (seed 1, aiLevel 3, scripted agents, 17664 matches per run).
Two scratch tree copies differing only in that flag (on = true); the repo flag stays false and `git diff main -- src tests` is empty.
All numbers are measurements. Gate: GO if no hero moves more than 5 pp on/off and stalemates/timeouts do not rise.

Run times (Mac, via cpu-slot, local clock): on 11:10:09 to 12:15:33 (65 min); off 12:15:33 to 13:21:44 (66 min). A first on
attempt (10:11:45) exited 75 (cpu-slot wait timed out, command NOT run, all slots held by other builders) and was relaunched
with a retry loop. Both runs exit 1 only because `balance:compare` diffs against the 8-seed baseline (see note).

## Per-hero win rate, off vs on

| hero | off | on | on minus off (pp) |
|---|---|---|---|
| lavax | 47.2% | 43.3% | -3.9 |
| sindarosa | 44.3% | 42.7% | -1.6 |
| morblass | 48.3% | 47.2% | -1.1 |
| echo | 50.5% | 49.5% | -1.0 |
| treenoc | 47.8% | 46.8% | -1.0 |
| umbrel | 53.3% | 52.6% | -0.7 |
| ouroth | 50.8% | 50.5% | -0.3 |
| wispera | 57.5% | 57.2% | -0.3 |
| ishimi | 51.4% | 51.2% | -0.2 |
| rokcore | 50.7% | 50.5% | -0.2 |
| cyclonius | 42.7% | 42.6% | -0.1 |
| durrok | 50.9% | 50.8% | -0.1 |
| zephra | 54.3% | 54.2% | -0.1 |
| abyssor | 49.2% | 49.7% | +0.5 |
| hyalia | 49.7% | 50.2% | +0.5 |
| nykra | 45.7% | 46.4% | +0.7 |
| quarrak | 50.9% | 51.6% | +0.7 |
| curomo | 52.1% | 52.9% | +0.8 |
| glimmaw | 47.8% | 48.6% | +0.8 |
| pax | 50.2% | 51.0% | +0.8 |
| vortigal | 49.7% | 50.5% | +0.8 |
| kindrel | 50.5% | 51.4% | +0.9 |
| fiara | 50.7% | 52.4% | +1.7 |
| brazgor | 53.6% | 56.3% | +2.7 |

Largest move: lavax -3.9 pp (brazgor +2.7, fiara +1.7). Stalemates 0 to 0, timeouts 0 to 0. Style melee vs ranged 51.4% (off) to
52.1% (on), stdErr 0.5 pp (report only).

## Note on the 8-seed measurement

The earlier 8-seed run (terrain-air-divert-measure) showed fiara -4.9 pp and zephra +4.4 pp. At 64 seeds fiara is +1.7 and
zephra -0.1 on/off, so those were sampling noise. Versus the 8-seed committed baseline both 64-seed runs show zephra about +5.3
(off 54.3%, on 54.2%), i.e. the baseline's seed sampling, not the flag.

## Verdict: GO

No hero moves more than 5 pp (max 3.9 pp, lavax) and stalemates/timeouts do not rise (0 to 0). The flag is NOT flipped here: the
flip still needs a `SIM_VERSION` bump, golden and baseline re-records with the reason, and the sim hold lifted.
Raw JSON and logs in the worktree `.scratch/` (on.json, off.json, on.try1.log, off.try1.log).
