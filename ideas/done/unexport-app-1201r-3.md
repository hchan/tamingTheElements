---
status: done
added: 2026-12-01
---

# Drop unused exports in hidden-mmr, rating-elo, online-ladder

## Problem

Exports in src/game/app/hidden-mmr.ts, rating-elo.ts and online-ladder.ts were not imported by any other file, which widens the public surface of src/game/app for nothing.

## Proposed fix

Drop the `export` keyword from the unused names in src/game/app/hidden-mmr.ts, rating-elo.ts and online-ladder.ts.

## Test

No test added; typecheck, lint and the existing tests cover the change.

Done: removed `export` from MMR_PROVISIONAL_GAMES, PAIR_WINDOW_PER_SECOND, HiddenMmr, RATING_K, SEASON_RESET_PERCENT, LadderRecorder (no outside uses; tsc -b clean).
