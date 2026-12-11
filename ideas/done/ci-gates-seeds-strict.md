---
status: done
priority: low
added: 2026-12-08
---

# CI gate scripts: strict --seeds / --seed parse

## Problem

`tools/ci/ability-usage-gates.ts`, `fun-gates.ts` and `ranged-spacing-gates.ts` read `Number(values.seeds ?? N)` and `Number(values.seed ?? 1)`. `--seeds abc` gives NaN, zero matches run, and the gate prints "ok (0 slots)" and exits 0.

## Proposed fix

Use `parseIntFlag` from `tools/sim/cli-flags.ts` (seeds 1..10000, seed 0..2147483647); each main already catches and returns 2.

## Test

`tests/repo/ci-gates-seeds-args.test.ts`: bad `--seeds` values and `--seed abc` return 2 naming the flag, and nothing runs (no output file written). Defaults unchanged.

Done: the three gates use parseIntFlag; bad flags return 2 before any match runs (ci-gates-seeds-strict).
