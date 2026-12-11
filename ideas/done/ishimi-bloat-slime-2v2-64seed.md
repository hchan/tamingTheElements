---
status: done
priority: medium
added: 2026-12-11
---
# Ishimi Bloat Slime 2v2 at 64 seeds

Goal: re-check the 8-seed 2v2 GO from [ishimi-bloat-slime-balance-measure](ishimi-bloat-slime-balance-measure.md) at 64 seeds (8-seed 2v2 wobbles about 5pp by itself). Measurement only: no retune, no flag flip, `git diff main -- src tests` empty. Method as in [pax-tusks-2v2-64seed](pax-tusks-2v2-64seed.md).

Method: two tree copies under the worktree `.scratch/on` and `.scratch/off` (src, tools, tests, docs copied; only `BLOAT_SLIME_ENABLED` in src/core/data/arcade-traps.ts and `ARCADE_AI_SLIME_ON` in src/core/agents/scripted-ai/arcade-slime.ts differ, true in ON). In each: `tools/ci/cpu-slot.ts -- tsx tools/sim/balance.ts --ruleset arcade --team-size 2 --seeds-2v2 64 --out <json>` (same as `balance:compare`), one run at a time. Notes: cpu-slot cancels a gate whose branch is already merged into main (exit 76; needed `TTE_CPU_SLOT_NO_CANCEL=1`), and its 30 min slot wait timed out once (exit 75) under other builders' load, so the runs were retried. About 60 min per run.

Result (measurements, 2026-12-11, 64 seeds, 17664 matches per run): verdict GO against the 5pp gate. Stalemates 0 -> 0 and timeouts 0 -> 0 in both runs (also 0 in the 8-seed baseline).

Flag on minus flag off, largest moves (pp; all 24 heroes within 1.1pp):

| hero | off % | on % | on - off |
|---|---|---|---|
| ishimi | 51.4 | 50.3 | -1.1 |
| rokcore | 50.7 | 51.5 | +0.8 |
| zephra | 54.3 | 55.0 | +0.7 |
| cyclonius | 42.7 | 43.3 | +0.6 |
| echo | 50.5 | 49.9 | -0.6 |
| nykra | 45.7 | 46.2 | +0.5 |
| sindarosa | 44.3 | 43.8 | -0.5 |

The other 17 heroes move 0.4pp or less. Style melee vs ranged 51.4% (off) -> 51.3% (on), mean win rate melee 0.507 -> 0.506.

- The 8-seed signals did not hold: rokcore +3.8, curomo +3.3, sindarosa -3.2 at 8 seeds become +0.8, +0.1, -0.5. Ishimi -2.2 (8 seeds) is -1.1 here, the one hero-specific signal, and its 1v1 -3.5pp from the earlier measure stays inside the gate.
- Baseline is noisy: against the recorded 8-seed `arcade-2v2-baseline.json`, even the flag-off control fails for zephra (+5.4) and the flag-on run fails for zephra (+6.1); also pax -4.1/-4.4 and quarrak -4.5/-4.4. Same cause as in the pax-tusks note, not the flags. The 2v2 baseline should be re-recorded at 64 seeds with a stated reason when a flag is flipped.
- Raw reports were `.scratch/on.json` and `.scratch/off.json` in the worktree (not committed).

Remaining: the flip itself still needs a SIM_VERSION bump and re-recorded goldens/baselines. Parent: ../brainstorm/signature-slot3-ishimi.md.
