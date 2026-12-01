---
status: done
added: 2026-12-01
---

# Drop unused exports in arcade pick, setup, versus

## Problem

TODO

## Proposed fix

TODO

## Test

TODO

Done: dropped `export` on ARCADE_HANDICAPS, StageChoice, PickForm, HANDICAP_DIFFICULTY, ArcadeOutcome, KEYS_HINT_MS (no outside uses; tsc -b clean).
