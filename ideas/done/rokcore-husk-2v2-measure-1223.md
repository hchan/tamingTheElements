---
status: done
priority: low
added: 2026-12-23
---

# Rokcore Husk 2v2 64-seed measure before the go-live flip

## Problem

The 1v1 64-seed remeasure ([rokcore-husk-remeasure-1223](../done/rokcore-husk-remeasure-1223.md)) gave rokcore +3.6 pp, GO under the 5 pp bar. The go-live flip still needs a 2v2 measure.

## Proposed fix

Measure only: `STONE_SHELL_ENABLED` (src/core/data/arcade-traps.ts:267) and `ARCADE_AI_SHELL_ON` (src/core/agents/scripted-ai/arcade-shell.ts:7) set true locally, then reverted; `git diff -- src` is empty at commit. No retune needed.

## Test

`balance:compare --ruleset arcade --team-size 2 --seeds 64 --out <file>` twice (flag off, flag on), same tree (main aaf7ac8252). Reports in the worktree `.scratch/rokcore-husk-2v2-measure-1223/` (off.json, on.json, logs; not committed).

## Progress

2026-12-23 (default 24-hero Arcade 2v2, scripted Normal AI, 64 seeds): flag off vs flag on, win rate per hero.

| Hero | Flag off | Flag on | Delta |
|---|---|---|---|
| rokcore | 53.1% | 53.7% | +0.6 pp |
| curomo | 47.5% | 48.8% | +1.3 pp |
| hyalia | 54.7% | 53.0% | -1.7 pp |
| echo | 46.2% | 47.2% | +1.0 pp |
| ishimi | 52.4% | 51.3% | -1.1 pp |
| lavax | 48.6% | 47.6% | -1.0 pp |

No hero moved more than 2 pp; the largest absolute move is hyalia -1.7 pp. The other 18 heroes are within 0.8 pp. Stalemates 1 -> 1, timeouts 0 -> 0.

Uncertainty (estimate): win rates are multiples of about 1.1 pp, so each hero has about 91 games per run and a standard error near 5 pp; the unpaired difference of two runs is roughly +-14 pp at 95%. Both runs use the same seeds, so the real interval is much narrower, but it is not quantified here. The 1v1 64-seed run (1472 games per hero) is the tighter evidence; this 2v2 run is a sanity gate that finds no large move.

Caveat: measured on tree aaf7ac8252, where Resonance Chime and Gnarlroot were still off; main has since gone live with both (da45d74df, d87fb214a). The Husk effect on rokcore is independent of those two, but a final 2v2 spot check after the flip is cheap insurance.

Note: both logs warn that the stored baseline was recorded with different `seeds`, so the "FAIL" rows against baseline (curomo, umbrel, wispera, zephra) are baseline-vs-64-seed noise and appear equally flag off and flag on (curomo +10.5/+11.8, umbrel +7.2/+7.0, wispera -5.2/-5.1, zephra -7.2/-6.4). They are not caused by the flip.

## Outcome

GO on the 2v2 bar (2026-12-23): rokcore +0.6 pp (53.1% -> 53.7%), under the 5 pp bar; no hero moved over 2 pp; stalemates 1 -> 1, timeouts 0 -> 0. With the 1v1 GO (+3.6 pp) both gates for the flip are met. Still needed for the flip itself: SIM_VERSION bump, golden/baseline re-record, test and doc edits. No src change committed.
