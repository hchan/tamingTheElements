---
status: done
added: 2026-12-23
priority: medium
parent: signature-slot3-echo
---
# Echo Resonance Chime: re-measure 9/700 at SIM_VERSION 174 (measurement only)

Parent: [signature-slot3-echo](../brainstorm/signature-slot3-echo.md). Method as [echo-chime-retune-sweep-2026-12-12](../done/echo-chime-retune-sweep-2026-12-12.md): scratch copies with the three flags on vs off, `tools/sim/balance.ts --ruleset arcade --roster full` (1v1) and `--team-size 2 --seeds-2v2 N`. GO = no hero moves 5 pp or more. Measurement only: `git diff main --stat -- src tests/fixtures` is empty.

## Outcome

Measurement (2026-12-23, SIM_VERSION 174, main 0a67d713c): `tools/sim/balance.ts --ruleset arcade --roster full`, 1v1, 16 seeds, 4416 matches per set, scratch copies with the three flags on (RESONANCE_CHIME_ENABLED, ARCADE_AI_CHIME_ON, ARCADE_AI_CHIME_ESCAPE_ON) vs untouched main (flags off). Win rate delta in pp (candidate minus off):

| Set | Mode | Max move hero pp | Verdict |
|---|---|---|---|
| 9 dmg / 700 cd | 1v1 (16 seeds, 4416 matches) | echo +5.7 (43.8 -> 49.5); next durrok -2.4, lavax -1.4, glimmaw -1.3, cyclonius -1.3; stalemates 1 -> 1, timeouts 0 -> 0 | NO-GO (5 pp or more) |
| 9 / 700 | 2v2 | not run (1v1 already NO-GO) | n/a |
| 9 / 800 | 1v1, 2v2 | not run: Mac load over 100, cpu-slot wait timed out (rc 75), run stopped by the coordinator | open, see follow-up |
| 8 / 700 | 1v1, 2v2 | not run, same reason | open, see follow-up |

Verdict: 9/700 is NO-GO at the current main (Echo +5.7 pp, 1.1 pp worse than the 2026-12-12 headroom run's +4.4; 1v1 at 16 seeds is noisy, 1 to 2 pp). Do not flip the flags with 9/700. Raw reports were scratch-only (`.scratch/echo-chime-remeasure-1223`). Follow-up: [echo-chime-remeasure-9-800-8-700](../brainstorm/echo-chime-remeasure-9-800-8-700.md).
