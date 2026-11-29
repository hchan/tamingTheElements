---
status: done
added: 2026-11-28
---

# Balance outlier: kindrel (1v1 Normal 59.8, 2v2 Normal 62.0, 2v2 Hard 77.2)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Verdict (re-measure, 2026-11-28, measurement only)

- Build: main `070550ba1` (SIM_VERSION as of that commit). Seeds: `--seed 1001 --seeds 16` (the report used seed 41, 8 seeds), 24 heroes, 276 pairings x 16 seeds = 4416 matches per cell, n = 368 games per hero, SE about 2.1 to 2.6 pp. Sides swapped on odd seeds, draws count half.
- Command per cell: `tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level {3,5} --seeds 16 --seed 1001` (one 1v1 Hard rerun ran without cpu-slot after a slot timeout; same command otherwise). Raw JSON in the worktree `.scratch/balance-kindrel/` (not committed).

| Cell | Report (seed 41, n=184) | Re-measure (seed 1001, n=368) | Rank of 24 | Pooled n=552 |
|---|---|---|---|---|
| 1v1 Normal | 59.8 | 53.3 (SE 2.6) | 5 | 55.5 |
| 2v2 Normal | 62.0 | 58.7 (SE 2.6) | 3 (abyssor 59.5, curomo 58.7) | 59.8 |
| 1v1 Hard | 52.7 | 50.3 (SE 2.6) | 12 | 51.1 |
| 2v2 Hard | 77.2 | 80.7 (SE 2.1) | 2 (treenoc 82.1, curomo 80.4) | 79.5 |

- 1v1 Normal outlier does not hold: 53.3 is inside the 40-60 bound and within the 45-55 band; the 59.8 was seed noise (about 2 SE).
- 2v2 Normal is high but within the 35-65 bound (and in a pack with abyssor/curomo); 2v2 Hard holds (about 80 %, top 2 on both seed sets), but Hard is wide for almost every hero (field range 27.7 to 82.1), so it is a Hard-tuning-surface issue, not kindrel-specific.
- Recommended action: no retune of kindrel. Close the 1v1 outlier. Optionally track 2v2 Normal/Hard (kindrel's fixed 2v2 partner may drive it) inside a general Hard-difficulty pass; any change needs a SIM_VERSION bump and golden/baseline re-record with a stated reason, and is owner-gated.
