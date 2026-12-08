---
status: done
added: 2026-12-01
---

# Split tools/sim/fun-metrics.ts

## Problem
tools/sim/fun-metrics.ts is 340 lines, above the file-size guideline (keep files small, split early).

## Proposed fix
Move the pure helpers (percentile, r3, countTrapTrigger, summariseDamage, TrapCounts) into tools/sim/fun-metrics-helpers.ts and re-export `percentile` from fun-metrics.ts so imports stay unchanged. No behaviour or output change.

## Test
tests/repo/fun-metrics-helpers.test.ts covers the moved functions directly; a mutation of one helper makes it fail. Existing tests/repo/fun-metrics.test.ts stays unchanged.
