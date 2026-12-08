---
status: done
added: 2026-11-28
---

# Balance outlier: curomo (2v2 Normal 59.2; extreme matchups in every cell, 2v2 Hard 79.9)

From [docs/BALANCE-24-REPORT.md](../../docs/BALANCE-24-REPORT.md) (seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp). Confirm with 16+ seeds on a second seed set before any change; a retune needs a SIM_VERSION bump and golden/baseline re-record with a stated reason.

- Size: S (re-measure) then M (retune).
- Owner-gated: no for the re-measure; yes for a change to a released hero.

## Re-measure (2026-11-28)

**Measurement** (not an estimate), main `fea8197d0`; no src/core, data, golden or baseline change, SIM_VERSION unchanged.
Second seed set: `--seed 7001 --seeds 16` (report used seed 41, 8 seeds), `--roster full`, `--ruleset arcade`, one run per cell through `cpu-slot`, one sim process at a time:
`tsx tools/sim/run-match.ts --tournament --json --ruleset arcade --roster full --team-size {1,2} --ai-level {3,5} --seeds 16 --seed 7001`.
Per hero n = 23 x 16 = 368 games, SE about 2.6 pp (binomial bound; pairings are not independent, so approximate). Raw JSON only in the worktree `.scratch/curomo/`.

| Cell | Report (seed 41, n=8) | Re-measure (seed 7001, n=16) | Rank of 24 now |
|---|---|---|---|
| 1v1 Normal | 49.5 | 50.1 | 12 |
| 2v2 Normal | 59.2 | 57.9 | 2 (kindrel 61.0 first) |
| 1v1 Hard | 73.4 | 74.5 | 5 (brazgor 84.8, pax 81.5, wispera 78.3 above) |
| 2v2 Hard | 79.9 | 80.2 | 1 |

All four cells reproduce within 1.5 pp (under 1 SE) on an independent seed set: not noise.

**Verdict: confirmed outlier on 2v2 (mild on Normal, strong on Hard) and on Hard generally; not an outlier in 1v1 Normal.**
- 1v1 Normal 50.1 and 2v2 Normal 57.9 are inside the standing bounds (1v1 .40-.60, 2v2 .35-.65, BALANCE.md R5): no Normal retune needed on these numbers.
- Hard 74.5 / 80.2 is far outside, but 22-23 of 24 heroes are outside on Hard (see balance-24-report-hard-ai-spread); curomo is top-5 and top-1 of an already wide spread.
- Not re-checked: the per-pairing 8-0 sweeps in the report (echo, fiara, lavax, morblass).

**Proposed retune sketch (not applied).** Nothing for Normal. For Hard, wait for the hard-ai-spread outcome (AI behaviour at level 5 likely drives the spread more than hero stats).
If curomo is still above about 70 afterwards, trim the stat or ability that makes it strongest in 2v2 by about 5-10 % (main damage or cooldown in `src/data`, chosen after reading the 2v2 matrix),
then SIM_VERSION bump, golden/baseline re-record with the reason "curomo 2v2 retune", and re-measure on seed 7001 plus a third set. Owner-gated (released hero).

Shipped: 9572f8638 Merge Curomo balance re-measure verdict (balance-24-report-curomo)
