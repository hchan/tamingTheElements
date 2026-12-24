---
status: done
priority: low
added: 2026-12-23
---

# Measure LAVAX_CLASH_IMMUNE_ENABLED (1v1 + 2v2, 64 seeds)

## Problem

`LAVAX_CLASH_IMMUNE_ENABLED` (src/core/data/arcade.ts) is listed as "Not measured" in docs/design/dark-flags.md. Measure only, before any go-live flip.

## Proposed fix

None. Flag flipped to true locally, `balance:compare` run, flag reverted; `git diff -- src` is empty. No src, golden, baseline or SIM_VERSION change.

## Test

Flag off vs flag on, same seeds, `TTE_CPU_LOAD_WAIT=1`:

- 1v1: `pnpm balance:compare --ruleset arcade --seeds 64`
- 2v2: `pnpm balance:compare --ruleset arcade --team-size 2 --seeds 64`

Raw logs: worktree `.scratch/lavax/{off,on}-{1v1,2v2}.log`. The committed baselines use other seed counts ("baseline params differ: seeds"), so the deltas below are off vs on, not vs baseline.

## Outcome

**NO-GO** (bar 5 pp): lavax gains +9.4 pp in 1v1 (54.3% -> 63.7%).

1v1 (flag off -> on), heroes moving over 2 pp:

| hero | off | on | delta |
|---|---|---|---|
| lavax | 54.3% | 63.7% | +9.4 pp (FAIL) |
| ishimi | 51.8% | 48.8% | -3.0 pp |
| morblass | 57.9% | 54.9% | -3.0 pp |

Stalemates 8 -> 8, timeouts 0 -> 0. Melee vs ranged 44.2% -> 44.0%.

2v2 (default roster), heroes moving over 2 pp:

| hero | off | on | delta |
|---|---|---|---|
| lavax | 48.6% | 52.9% | +4.3 pp |
| morblass | 47.6% | 44.3% | -3.3 pp |
| glimmaw | 53.2% | 56.0% | +2.8 pp |
| ishimi | 52.4% | 50.1% | -2.3 pp |

No hero at 5 pp in 2v2. Stalemates 1 -> 1, timeouts 0 -> 0. Melee vs ranged 49.4% -> 49.2%. 2v2 background noise (same seeds) is large: curomo, umbrel, wispera and zephra already fail 5 pp against the baseline with the flag off.

Rough interval (estimate, not computed from the report): earlier 2v2 notes put one hero at about 1.1 pp standard error per run, so an off-vs-on delta is about plus or minus 3 pp at 2 sigma. The lavax 1v1 +9.4 pp is well outside that; the 2v2 +4.3 pp is borderline; ishimi and morblass at -3 pp are within noise.

Recommendation: do not flip as tuned. The flag does what it is meant to (lavax stronger), but too much: a 1v1 lavax at 63.7% would be the top hero by 7 pp. A retune (shorter immunity window or partial immunity) would be needed before re-measuring.

dark-flags.md verdict cell to update: NO-GO 2026-12-23: lavax +9.4 pp (1v1), +4.3 pp (2v2); ishimi and morblass about -3 pp; see ideas/done/lavax-clash-immune-measure-1223.md
