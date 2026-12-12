---
status: done
priority: low
added: 2026-12-12
---

# Unit test for board-demo-points

## Problem

`enableDemoPowerPoints` in src/game/app/board-demo-points.ts had no test.

## Proposed fix

Add src/game/app/board-demo-points.test.ts.

## Test

The new test fails when the `enablePowerPoints` call is removed.
