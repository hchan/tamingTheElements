---
status: done
added: 2026-12-16
sim: no
priority: medium
---
# Mutation probe: tools/sim pure helpers (mutation-probe-tools-gen-1216)

Probed fun-metrics-helpers, sim-flag-override, ai-duel-summary and pair-stats (tools/gen had no pure helper with a sibling test and no side effects). 8 mutations, each run against its sibling test, then against the new file `tests/repo/tools-pure-mutation-probes.test.ts`.

| Module | Mutation | Before (sibling test) | Test added |
|---|---|---|---|
| fun-metrics-helpers percentile | drop `Math.min(len-1, ...)` clamp | green (survived) | yes: p = 1 |
| fun-metrics-helpers summariseDamage | `Math.max` -> `Math.min` for top share | red | no |
| fun-metrics-helpers summariseDamage | zero-total guard `0` -> `1` | green (survived) | yes: all-zero damage |
| sim-flag-override | remove `'on'` from ON set | green (survived) | yes: `=on` / `=1` |
| sim-flag-override | invert label `1`/`0` | green (survived; label untested) | yes: simFlagOverrideLabel |
| ai-duel-summary | count draws in the decided denominator | red | no |
| pair-stats wilson | `n <= 0` -> `n < 0` | red | no |
| pair-stats expectedPair | `-0.5` -> `-0.4` | red | no |

Also added an uneven-share case (75/25) to the damage test. No source file changed; all mutations reverted.
