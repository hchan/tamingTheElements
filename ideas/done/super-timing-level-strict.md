---
status: done
added: 2026-12-01
---

# super-timing --level and gaps strict parse

## Problem

The CLI parsed --level and --gaps with Number: --level x gave NaN, gaps "1,,2" gave 0.

## Proposed fix

Exported parseLevel (integer 1..5, the AI level range, numerals only) and parseGaps (comma list of non-negative integers, no empty entries). A bad value throws UsageError naming the flag; the CLI exits 2.

## Test

tests/repo/super-timing.test.ts covers x, empty, 0x2, 1e0, -1, 0, 6 for level and 1,,2 / 1,a / comma / empty for gaps.

Done: strict parsers added in tools/sim/super-timing.ts with tests.
