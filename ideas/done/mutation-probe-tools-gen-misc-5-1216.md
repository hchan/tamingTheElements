---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of tools/gen and tools/sim helpers (arcade-script, ai-duel-args, control-streaks-args, ai-variety-summary, cli-flags, ai-duel-summary)

About 45 one-line mutations applied by hand, then only the sibling test run, then reverted by `git checkout -- <file>`. Survivors got a case in tests/repo/tools-gen-misc-5-mutation-probes.test.ts that goes red with the mutation. No real bugs found.

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| gen/arcade-script | step `ticks < 0` to `< 1` | green | zero-length step allowed |
| gen/arcade-script | until `tick < this.tick` to `<=` | green | until(current tick) is a no-op |
| gen/arcade-script | buildScript default `Math.max` to `p1.tick` | green | pads to the longer track |
| sim/ai-variety-summary | stall list `slice(0, 6)` to 5 | green | seven races list six |
| sim/control-streaks-args | add `naive` to VALUE_FLAGS | green | `--naive=1` unknown |
| sim/ai-duel-args | seeds max 100000 to 99999 | green | max accepted, 100001 rejected |
| sim/cli-flags | `\d+` to `\d*` | green | empty string rejected |
| sim/ai-duel-summary (all 7 rows) | rate, seconds, field swaps | red | |
| sim/control-streaks-args (other 9 rows) | defaults, bounds, split | red | |

Equivalent, not tested: ai-variety describe `rates.length > 0` to `> 1` (spread is 0 either way); control-streaks `s === undefined ||` (TS narrowing only).
