---
status: done
priority: medium
added: 2026-12-11
---
# Super jump retune measurement (dark)

Goal: measure candidate super jump constants (speed, recovery, cooldown) at Hard with `SUPER_JUMP_ENABLED` and `ARCADE_AI_SUPER_JUMP_ON` forced true locally (both reverted, flags false in the commit), against the flags-off Hard baseline `tests/fixtures/balance/arcade-hard-baseline.json`, using `pnpm balance:compare --ruleset arcade --roster full --ai-level hard`. Pattern: roll-retune-measure. Parent: [mvc-dash-roll-cancel](../in-progress/mvc-dash-roll-cancel.md). No baseline, golden or SIM_VERSION change (stays 155).

Numbers are measurement of one run per set (Hard AI is noisy, so read them as estimates; tolerance 5.0 pp). "Sum" is the sum of absolute deltas over all 24 heroes.

| set (speed / recovery / cooldown) | heroes beyond 5 pp | sum abs delta | worst deltas |
|---|---|---|---|
| shipped 1800 / 24 / 100 | 10 | 137.0 | morblass -18.4, lavax -16.6, quarrak +15.0, umbrel +14.7 |
| A 1500 / 36 / 200 | 8 | 113.8 | lavax -15.8, morblass -14.9, quarrak +12.5, rokcore -10.9 |
| B 1400 / 36 / 300 | 6 | 88.1 | morblass -11.1, lavax -10.9, rokcore -8.2, abyssor +7.4 |
| C 1500 / 24 / 300 | 6 | 82.6 | lavax -9.8, morblass -9.2, abyssor +7.1, quarrak +7.1, umbrel +7.1, brazgor +5.7 |
| D 1400 / 30 / 200 | 6 | 100.3 | lavax -15.5, morblass -13.0, rokcore -12.0, umbrel +10.9 |

Best: C (same count as B and D, lowest sum and smallest worst delta). Normal-AI 1v1 full roster with C and the flags on: 0 of 24 beyond 5 pp, every delta +0.0 (the AI super jump is gated to Hard, so Normal never uses it).

Verdict: still NO-GO (6 of 24 beyond 5 pp, goal was 5 or fewer), but strictly better than the shipped set (10 of 24), so C is committed as estimate constants: 1500 / 24 / 300. Flags stay false. Remaining: more cooldown or a per-hero look at lavax, morblass, abyssor, quarrak, umbrel.
