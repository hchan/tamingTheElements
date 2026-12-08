---
status: done
added: 2026-12-01
---

# Edge-case tests for lifeSpreadHint

## Problem
`lifeSpreadHint` in src/ui/screens/hero-info.ts picks high/average/low from roster terciles, but no test pins its boundaries (the `>=` upper cut, the strict `<` lower cut, small rosters, equal values).

## Proposed fix
Add edge-case tests to src/ui/screens/hero-info.test.ts. No source change.

## Test
Roster under 3, all-equal and in-between values give average; exactly the upper cut gives high; below the lower cut gives low. Mutation: `life >= hi` to `>` must fail a test.
