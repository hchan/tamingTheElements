---
status: done
priority: low
added: 2026-12-23
---

# Rokcore Husk 1v1 re-measure at 64 seeds

## Problem

The 16-seed flip measure ([signature-slot3-rokcore-flip-1223](../done/signature-slot3-rokcore-flip-1223.md)) gave rokcore +7.8 pp 1v1 (NO-GO, bar 5 pp) with a standard error near 2.6 pp. Re-measure at 64 seeds before any retune.

## Proposed fix

Measure only: `STONE_SHELL_ENABLED` and `ARCADE_AI_SHELL_ON` set true in the worktree (reverted, nothing committed under src), `balance:compare --ruleset arcade --seeds 64` flag-off vs flag-on, same tree (main 7940ba6350). No retune was needed.

## Test

`balance:compare --ruleset arcade --seeds 64 --out` twice, reports in the worktree .scratch (not committed).

## Progress

2026-12-23 (measurement; SIM_VERSION as on main 7940ba6350; default 24-hero Arcade 1v1, scripted Normal AI, 64 seeds, 17664 matches per run, 1472 games per hero per run):

| Hero | Flag off | Flag on | Delta |
|---|---|---|---|
| rokcore | 46.9% | 50.5% | +3.6 pp |
| vortigal | 45.6% | 44.7% | -0.9 pp |
| umbrel | 56.3% | 55.5% | -0.8 pp |
| sindarosa | 56.5% | 57.1% | +0.6 pp |
| hyalia | 56.0% | 55.5% | -0.5 pp |
| ishimi | 51.8% | 51.3% | -0.5 pp |

Stalemates 8 -> 8, timeouts 0 -> 0. Uncertainty (estimate): one hero's win rate over 1472 games has a standard error near 1.3 pp, so the unpaired difference of two runs is about +-3.6 pp at roughly 95%; the runs share seeds, so the real interval is narrower. Rokcore +3.6 pp is therefore under the 5 pp bar, with the upper end of the interval near the bar. The 16-seed +7.8 pp was mostly noise (about 3 SE at 2.6 pp).

Retune: not tried, the delta is under 5 pp. If a margin is wanted, lower `SHELL_LIFE_TICKS` 300 -> 240 or raise `SHELL_COOLDOWN_TICKS` 650 -> 750 (estimates, unmeasured).

Recommendation: GO for the 1v1 bar. The flip still needs the 2v2 measure (flag-off record exists; earlier 2v2 at 64 seeds gave +1.7 pp), SIM_VERSION bump, golden/baseline re-record and the test and doc edits listed in the NO-GO record.

## Outcome

GO on the 1v1 bar (2026-12-23): the 64-seed `balance:compare --ruleset arcade --seeds 64` measure, flag off vs on, moved rokcore +3.6 pp (46.9% -> 50.5%), every other hero within 0.9 pp, stalemates 8 -> 8, timeouts 0 -> 0. No src change committed; no retune needed.
