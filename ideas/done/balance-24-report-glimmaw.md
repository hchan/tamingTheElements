---
status: done
added: 2026-11-28
---

# Balance outlier: glimmaw (2v2 Normal 56.0)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Verdict (2026-11-28, measurement only; SIM_VERSION as of main 070550ba1)

- Command: `tsx tools/ci/cpu-slot.ts -- tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size 2 --ai-level 3 --seeds 16 --seed 97` (2v2 Normal, 276 pairings x 16 seeds = 4416 matches, sides swapped on odd seeds, about 17 min). Seed set 97 differs from the report's 41. Raw JSON not committed.
- glimmaw: 53.3 % (n = 23 x 16 = 368 games, SE 2.6 pp), rank 7 of 24 (report: 56.0 %, rank 4, SE 3.7 pp). Field mean 50.0 %.
- Pooled over both seed sets: about 54.2 % (n = 552, SE about 2.1 pp), 2.0 SE above 50 but 10.8 pp inside the 2v2 upper bound of 65 % (BALANCE.md R5).
- Outliers on this set instead: morblass 34.2 % and durrok 35.1 % (below the .35 line; the report also had both low), quarrak 40.8 %. Top is kindrel 59.2 %, abyssor 58.4 %.
- Outlier does not hold: regression toward 50 %, mild strength at most. Recommended action: none for glimmaw (no retune, no SIM_VERSION bump). Low-end morblass/durrok are the better follow-up candidates.

Shipped: 1da30d01a 2026-11-28 (verdict: outlier does not hold, no retune).
