---
status: done
added: 2026-12-01
---

# Drop unused exports in arcade pick, setup, versus

## Problem

Exports in src/game/app/arcade-pick.ts, arcade-setup.ts and arcade-versus.ts were not imported by any other file, which widens the public surface of src/game/app for nothing.

## Proposed fix

Drop the `export` keyword from the unused names in src/game/app/arcade-pick.ts, arcade-setup.ts and arcade-versus.ts.

## Test

No test added; typecheck, lint and the existing tests cover the change.

Done: dropped `export` on ARCADE_HANDICAPS, StageChoice, PickForm, HANDICAP_DIFFICULTY, ArcadeOutcome, KEYS_HINT_MS (no outside uses; tsc -b clean).
