---
status: done
added: 2026-12-23
priority: low
parent: signature-slot3-echo
---
# Echo Resonance Chime: measure 9/800 and 8/700 (1v1, then 2v2)

9/700 is NO-GO at SIM_VERSION 174 (Echo +5.7 pp 1v1, [echo-chime-remeasure-1223](../done/echo-chime-remeasure-1223.md)). Measure `CHIME_DAMAGE`/`CHIME_COOLDOWN_TICKS` 9/800 and 8/700 with all three chime flags on vs off, same tooling and seeds (1v1 16 seeds `--roster full`; 2v2 `--seeds-2v2 16` to 64 for any set that passes 1v1). GO = no hero moves 5 pp or more. Run when Mac load is normal through `cpu-slot` (the last attempt exited 75 at load over 100). Measurement only.

## Outcome

Measured 2026-12-23 on main d6f0ed0c02 (SIM_VERSION 174). No src/core edit: scratch copies of `src`, `tools`, `tests/fixtures` under `.scratch/echo-chime-remeasure-9-800-8-700/{a,b,off}` (a = 9/800, b = 8/700, off = untouched), because no env or CLI override exists for `CHIME_DAMAGE`/`CHIME_COOLDOWN_TICKS` or the chime flags. In a and b `RESONANCE_CHIME_ENABLED`, `ARCADE_AI_CHIME_ON` and `ARCADE_AI_CHIME_ESCAPE_ON` are true. Commands, each run from the copy's directory:

- 1v1: `tsx tools/ci/cpu-slot.ts -- tsx tools/sim/balance.ts --ruleset arcade --roster full --out X.json` (16 seeds, 4416 matches; deltas vs the committed `arcade-full-baseline.json`, which the parent measured as equal to flags off).
- 2v2: same with `--ruleset arcade --team-size 2 --seeds-2v2 16 --out X.json` for a, b and off (the committed 2v2 baseline has 8 seeds, so a flags-off 16-seed run is the reference; 4416 matches, stalemates 0, timeouts 0).

1v1 (pp vs flags off, 16 seeds): both pass.

| Set | Echo | other largest movers | stalemates/timeouts | Verdict |
|---|---|---|---|---|
| 9 / 800 | +3.2 (43.8 -> 47.0) | kindrel +1.6, glimmaw -1.4, lavax -1.3, cyclonius -1.3 | 1->1, 0->0 | pass |
| 8 / 700 | +4.0 (43.8 -> 47.8) | lavax -1.9, glimmaw -1.7, kindrel +1.6, durrok -1.4 | 1->1, 0->0 | pass |

2v2 (pp vs the flags-off 16-seed run):

| Hero | off % | 9/800 | 8/700 |
|---|---|---|---|
| echo | 43.2 | +3.3 | +5.7 |
| quarrak (Echo's partner) | 44.8 | +5.5 | +3.0 |
| treenoc | 47.0 | -1.3 | -3.0 |
| ouroth | 51.9 | -2.4 | -1.1 |
| vortigal | 45.9 | -1.3 | -2.1 |
| lavax | 51.1 | -1.6 | -1.1 |
| every other hero | | within 1.4 | within 1.4 |

Verdicts (GO = no hero moves 5 pp or more):
- 9 / 800: NO-GO. 1v1 passes; 2v2 Quarrak +5.5 (Echo's fixed partner). 16 seeds is noisy (1 to 2 pp), so this is marginal; Echo itself is +3.3.
- 8 / 700: NO-GO. 1v1 passes (+4.0); 2v2 Echo +5.7.

Best so far remains the 2026-12-12 c3 (10 / 700: 1v1 Echo +3.0, 2v2 Echo +1.4, Quarrak +5.0 at 64 seeds). Do not flip the flags on any of these sets without a 64-seed 2v2 run. Raw reports were scratch-only. `git diff main --stat -- src tests/fixtures` is empty.
