---
status: done
added: 2026-12-01
---

# e2e-slowest --top default NaN empties table

## Problem

`val('--top')` in tools/ci/e2e-slowest.ts reads argv[0] when `--top` is missing (indexOf -1 + 1), so Number gives NaN and slice(0, NaN) returns an empty table. `--top abc` does the same.

## Proposed fix

Exported pure `parseTop(argv)`: the given value only if a finite positive integer, else 15. Used in main.

## Test

tests/repo/e2e-slowest.test.ts covers no --top, `--top abc`, `--top 5`, and the old inline expression yielding NaN.
