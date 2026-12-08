---
status: done
added: 2026-12-01
---

# Link quality: stall-rate floor boundary test

## Problem

`stallRate` in `src/game/net/link-quality.ts` ignores stalls below `STALL_MIN_UPDATES` (250 updates). The test only checks 100 updates, so changing `>=` to `>` (floor at 251) would pass unnoticed.

## Proposed fix

Test-only: pin the floor edge in `src/game/net/link-quality.test.ts`.

## Test

At 249 updates with a 10 % stall rate (25 stalls) the grade is `good` (rate counted as 0); at exactly 250 updates with 25 stalls (10 %) it is `poor`. Mutation: `>=` to `>` in `stallRate` must fail it.
