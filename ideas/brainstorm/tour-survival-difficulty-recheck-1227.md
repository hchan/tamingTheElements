---
status: idea
added: 2026-12-27
priority: medium
---
# World Tour and Survival are still fairly hard after the fight rules that went live since 2026-12-24

## Problem

Orbs, the guard feint and cast abort, the partner assist and computer opponent changes went live after the World Tour difficulty
curve was last measured (ideas/done/tour-real-fights-check-1224.md). Nobody has re-measured Tour or Survival since.

## Files

- tools/sim/tour-real-fights.ts, tools/sim/tour-real-fights-cli.ts (read-only runner)
- src/game/app/tour-model.ts, src/game/app/survival-run.ts (only if a fight became a wall, trivial or endless)

## Test

A failing test for any fix in Tour or Survival data outside src/core; none when the measurement is fine.

## Acceptance

Same seeds, teams and player bots as the earlier check; a before and after table with sample sizes; every broken fight either fixed in
the app layer with a test, or written down here with a proposed fix.
