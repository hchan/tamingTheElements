---
status: done
added: 2026-12-01
---

# guide-data trapVariants test

## Problem

`trapVariants` in `src/ui/screens/guide-data.ts` reads `TRAP_NAMES[i + 1]` and `TRAP_DESCRIPTIONS[i + 1]` with a `''` fallback. A shifted index or a short table would show wrong or empty Guide rows, and no test covers it.

## Proposed fix

Add a colocated test `src/ui/screens/guide-data.test.ts`. No source change.

## Test

`trapVariants()` has 4 entries (one per `TrapKind` 1..4), no name or effect is `''`, the first name equals `TRAP_NAMES[1]`. Mutation: change `i + 1` to `i`; the test must fail.
