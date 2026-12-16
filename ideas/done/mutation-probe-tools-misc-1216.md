---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Hand-mutation probe of pure tools/ helpers (sim, gpu-queue, live-match)

One mutation per row applied by hand, then only the module's own test files run (pair-stats, ai-duel-summary, gpu-client-plan and gpu-queue-unknown-state-pure, sim-cli-int, live-match-args), then reverted by `git checkout`. "Before" is the result with the existing tests; green rows got a case in tests/repo/tools-misc-mutation-probes.test.ts that goes red with the mutation. (gpu-jobs-cli.test.ts is slow and was left out of the runs, so a green row there may be covered by it.)

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| sim/pair-stats | `n <= 0` to `n < 0` (wilson) | red | |
| sim/pair-stats | drop `Math.max(0, ...)` lower clamp | red | |
| sim/pair-stats | drop `Math.min(1, ...)` upper clamp | green | wilson(5, 5).hi is exactly 1 |
| sim/pair-stats | expectedPair `- 0.5` to `- 0.4` | red | |
| sim/pair-stats | expectedPair lower clamp 0 to 0.01 | red | |
| sim/pair-stats | `expected < lo \|\| > hi` to `<= \|\| >=` | green | none (equal needs an exact float tie; judged equivalent in practice) |
| sim/pair-stats | n = 0 rate 0.5 to 0 | green | pairResidual(0, 0, ...).p is 0.5 |
| sim/pair-stats | `n > 0 &&` to `n >= 0 &&` (significant) | green | none (equivalent: with n = 0 the interval is 0..1) |
| sim/ai-duel-summary | `\|\| 1` to `\|\| 0`, `* 1000` to `* 100`, `/ 50` to `/ 60`, line text (`s`, draws), `matches` + 1 | red (6 rows) | |
| gpu-queue/client-pure | poll floor `>=` to `>` | green | pollMsOf at exactly the floor |
| gpu-queue/client-pure | poll ceiling `<=` to `<` | green | pollMsOf at exactly the ceiling |
| gpu-queue/client-pure | nextOffset `>=` to `>` | green | none (equivalent: equal returns prev either way) |
| gpu-queue/client-pure | nextOffset drop `Number.isInteger` | green | nextOffset(7.5, 5) is 5 |
| gpu-queue/client-pure | cancelled exit 130 to 131; non-numeric rc `0` for failed | red (2 rows) | |
| gpu-queue/client-pure | UNKNOWN_STATE_POLLS 3 to 4 | green | constant pinned to 3 |
| gpu-queue/client-pure | drop `cancelling` from KNOWN_STATES | green | cancelling is a known state |
| gpu-queue/client-pure | effectiveLane drop `!` (cpu-unit caps check) | red | |
| gpu-queue/client-pure | top/raw-priority branch drops effectiveLane | green | cpu-unit with only raw-priority goes to cpu-short |
| gpu-queue/client-pure | `priority === 'high'` to `!== 'normal'` | green | none (equivalent: top returns earlier) |
| gpu-queue/client-pure | graceMsOf drop digits-only regex | red | |
| sim/cli-int | `\d{1,15}` to `\d{1,14}` | green | 15-digit value accepted |
| sim/cli-int | `n >= min` to `n > min` | red | |
| sim/cli-int | `n <= max` to `n < max` | green | exact max accepted |
| sim/cli-int | missing value with no fallback `''` to `"0"` | green | missing value throws when min is 0 |
| live-match-args | `n > 0` to `n >= 0` (parseBatches) | green | `'0'` rejected |
| live-match-args | DEFAULT_BATCHES 20 to 21 | green | unset gives 20 |
| live-match-args | drop `Number.isSafeInteger` | green | 20-digit value rejected |
| live-match-args | drop `-h` help alias | red | |
| live-match-args | `startsWith('--')` to `startsWith('-')` | red | |

Every added case was run against its mutation (red) and without it (green, 9 of 9 pass).
