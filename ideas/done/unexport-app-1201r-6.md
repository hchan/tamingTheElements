---
status: done
added: 2026-12-01
---

# Drop unused exports in tour windup, hour, match

## Problem

Exports in src/game/app/tour-windup.ts, tour-hour.ts and tour-match.ts were not imported by any other file, which widens the public surface of src/game/app for nothing.

## Proposed fix

Drop the `export` keyword from the unused names in src/game/app/tour-windup.ts, tour-hour.ts and tour-match.ts.

## Test

No test added; typecheck, lint and the existing tests cover the change.

Done: dropped export on WINDUP_NAME, WINDUP_DEPTH, TourHour, TourFight (no outside uses; tsc -b clean).
