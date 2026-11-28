---
status: in-progress
added: 2026-11-11
sim: yes (ARCADE_2V2_LIFE_PM, baselines) | size: small | blocked-by: low Mac load for balance:compare
---

# 2v2 balance outliers and Hard stalemates

2v2: Echo +7.4, Rokcore -8.0, Wispera -6.8 pp. Hard 1v1 stalemates (18 vs 12). Use `pnpm balance:compare`.

## Findings (2026-11-14, balance-outliers agent)

No sim change made. Arcade 2v2 (8 seeds, 528 matches, about 88 matches per race) at SIM_VERSION 59: Echo 58.0%, Pax 43.2%.
Probed `ARCADE_2V2_LIFE_PM` (`pnpm balance:compare --ruleset arcade --team-size 2`):

| echo / pax life pm | Echo | Pax | other races moved |
|---|---|---|---|
| 640 / 612 (baseline) | 58.0 | 43.2 | - |
| 600 / 655 | 58.0 | 54.5 | Sindarosa -9.1, Cyclonius +8.0 |
| 540 / 635 | 43.2 | 52.3 | Rokcore -15.9 (untouched), Echo -14.8 |
| 575 / 640 | 60.2 | 45.5 | Rokcore -11.4 (untouched) |

The response is non-monotone (less Echo life gave more wins at 575; Pax 635 -> 640 is 52.3 -> 45.5; untouched Rokcore swings 11-16 pp),
so the 2v2 tournament's noise at 8 seeds (about +-8 pp per race) exceeds the effect of any life tweak. Tuning two races on it would
be fitting noise. To resolve: raise `ARCADE_2V2_PARAMS.seeds` (16+, a baseline re-record with its reason) or use the random-partner
harness (`tools/sim/snag-trap-teams.mts partners`) first, then re-fit echo down and pax up by about 5 percent each.
Hard 1v1 stalemates not examined.

## Findings (2026-11-28, balance-outliers findings pass)

No src/core change, no `balance:record`. The 24-hero report (branch `worktree-agent-a41dd8f4c399ee7f7`, `balance-24-report`, queued; `docs/BALANCE-24-REPORT.md`, seed 41, 8 seeds, SIM_VERSION 122, SE about 3.7 pp, all 24 heroes) supersedes the 2026-11-11 numbers:

- 2v2 Normal, the original outliers: echo 45.7 (was +7.4 pp), rokcore 54.9 (was -8.0), wispera 53.3 (was -6.8), pax 45.1. All four sit inside 45-55 %, so the old outliers are not reproduced on the 24-hero roster (consistent with the 2026-11-14 finding that 8-seed 2v2 noise exceeds the effect). Nothing to retune from this idea.
- Hard stalemates, measured: draws 6 (1v1 Hard) and 10 (2v2 Hard) of 2208 matches each (0.3 % and 0.5 %), so they are rare, not a balance problem. The real Hard issue is the spread (1v1 Hard 17.1-83.2; hyalia 17.1, pax 83.2), tracked in `balance-24-report-hard-ai-spread.md` on that branch.
- Still open: a 16+ seed re-measure of 2v2 Normal for echo and pax (45.7 and 45.1, borderline); only worth doing together with the hard-ai-spread re-measure.

Follow-up (1): after the report branch merges, fold this idea into `balance-24-report-hard-ai-spread` and close it as done.
