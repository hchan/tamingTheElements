---
status: done
added: 2026-12-01
---

# ability-usage --seeds NaN accepted

## Problem

`tools/sim/ability-usage.ts` did `Number(values.seeds ?? 4)`, so `--seeds abc` gave NaN and the measurement loop ran zero matches, printing an empty report with exit 0.

## Fix (done)

Exported `parseSeeds` rejects non-numeric, NaN, non-integer and <= 0 values with `--seeds must be a positive integer, got "<raw>"`; `main` prints it to stderr and exits 2.

## Test

`tests/repo/ability-usage.test.ts` ("ability usage --seeds"): fails without the change (no `parseSeeds` export).
