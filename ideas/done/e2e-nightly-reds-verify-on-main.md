---
status: done
priority: low
added: 2026-12-14
---

# Verify the nightly reds are fixed on merged main

## Problem

The nightly for b6284cd failed 8 of 378 specs. Seven were fixed on main since (arcade-pan x2, arcade-stage-floors and round-result, cutin and roster24-pick, playtest-replay). "Fix means verified on main" needs a same-run rerun of those spec files on merged main.

## Proposed fix

No source edit. Run the six spec files together on the PC router at main HEAD 1462f8ebf1217704c51ea7bfd20e1edc9a7c66ef and record the result here.

## Test

`corepack pnpm e2e -- tests/e2e/arcade-pan.spec.ts tests/e2e/arcade-stage-floors.spec.ts tests/e2e/round-result.spec.ts tests/e2e/cutin.spec.ts tests/e2e/roster24-pick.spec.ts tests/e2e/playtest-replay.spec.ts`

Result: 29 passed, 0 failed, 0 skipped (6m59s). Per spec:

- arcade-pan.spec.ts: 7 passed, 0 failed
- arcade-stage-floors.spec.ts: 4 passed, 0 failed
- round-result.spec.ts: 2 passed, 0 failed
- cutin.spec.ts: 3 passed, 0 failed
- roster24-pick.spec.ts: 12 passed, 0 failed
- playtest-replay.spec.ts: 1 passed, 0 failed

```
PC e2e 20261214-175154-short-030208 1ca1e3d short x1: 29 passed, 0 failed, 0 skipped, 6m59s (queue 0s)
e2e ran on: PC (queue job raw-20261214-175154-short-030208, short lane, sha 1ca1e3d = snapshot of HEAD 1462f8e, 2026-12-14T10:05-08:00) -> exit 0
```

Sha: HEAD 1462f8ebf1217704c51ea7bfd20e1edc9a7c66ef (equal to main). All seven reds verified green on main.
