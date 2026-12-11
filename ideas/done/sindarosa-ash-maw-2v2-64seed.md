---
status: done
priority: medium
added: 2026-12-11
---
# Sindarosa Ash Maw 2v2 at 64 seeds

Goal: re-check the 2v2 result of [sindarosa-ash-maw-balance-measure](sindarosa-ash-maw-balance-measure.md) (8 seeds, abyssor -3.8pp; an 8-seed 2v2 run wobbles about 5pp by itself) at 64 seeds, as done for [pax-tusks-2v2-64seed](pax-tusks-2v2-64seed.md). Measurement only: no sim change, no flag flip, `git diff main -- src tests` empty.

Method: two tree copies of main (e300a7ab) under the worktree `.scratch/on` and `.scratch/off` (`node_modules` symlinked), differing only in `ASH_MAW_ENABLED` (src/core/data/arcade-traps.ts) and `ARCADE_AI_MAW_ON` (src/core/agents/scripted-ai/arcade-maw.ts), both true in `on`, both false in `off`. In each, one at a time through `tools/ci/cpu-slot.ts`: `balance:compare --ruleset arcade --team-size 2 --seeds-2v2 64 --out <json>` (single-threaded; 17664 matches per run, the released 24-hero 2v2 set; `--roster full` cannot combine with `--team-size 2`). Raw reports were `.scratch/on.json` and `off.json` (not committed). About 65 min per run.

Result (measurements, 2026-12-11, 64 seeds, 17664 matches per run, stalemates 0 and timeouts 0 in both): verdict GO. Largest flag-on minus flag-off move is abyssor -1.5pp; every hero is within 5pp (gate 5pp).

| hero | off % | on % | on minus off (pp) |
|---|---|---|---|
| abyssor | 49.2 | 47.7 | -1.5 |
| sindarosa | 44.3 | 43.1 | -1.2 |
| vortigal | 49.7 | 48.6 | -1.1 |
| fiara | 50.7 | 51.6 | +0.9 |
| kindrel | 50.5 | 51.4 | +0.9 |
| wispera | 57.5 | 58.4 | +0.9 |
| pax | 50.2 | 51.0 | +0.8 |
| treenoc | 47.8 | 48.6 | +0.8 |
| rokcore | 50.7 | 51.3 | +0.6 |
| brazgor | 53.6 | 53.1 | -0.5 |

The other 14 heroes move 0.3pp or less (cyclonius -0.3, echo -0.3, ouroth +0.3, curomo -0.2, glimmaw +0.2, hyalia -0.2, nykra -0.2, quarrak +0.2, umbrel +0.2, durrok +0.1, ishimi +0.1, morblass -0.1, zephra -0.1, lavax +0.0).

- Abyssor -3.8pp at 8 seeds shrinks to -1.5pp at 64: the 8-seed figure was mostly noise. Sindarosa herself, the Maw owner, is -1.2pp (44.3 -> 43.1), the second largest move.
- Tool output vs the 8-seed `arcade-2v2-baseline.json` fails the tolerance for both copies (it is a noisy 8-seed sample, same as in the Pax run); only the on-minus-off comparison above is the gate.

Remaining: flip with SIM_VERSION bump and re-recorded goldens/baselines (re-record the 2v2 baseline at more seeds, with a stated reason), view painter, Help text. Parent: ../brainstorm/signature-slot3-sindarosa.md.
