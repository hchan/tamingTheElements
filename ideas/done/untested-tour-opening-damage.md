---
status: done
priority: medium
added: 2026-12-12
---

# Unit tests for tour-opening-damage

## Problem

`tools/sim/tour-opening-damage.ts` (`openingDamage`) had no unit tests; only the summarize module and the CLI arg parser were covered.

## Proposed fix

Add `tests/repo/tour-opening-damage.test.ts`: determinism, seed and damage shape, all three player kinds with and without the rush, custom roster and the three-hero rule, summarize on real rows. 1 s windows keep it under 1 s.

## Test

`tests/repo/tour-opening-damage.test.ts` (8 tests).

## Note

`openingDamage(..., seconds = 0)` never sets `start` (stays -1) and returns a meaningless negative damage. The CLI rejects 0, so it is unreachable from the tool; not changed.
