---
status: done
added: 2026-12-01
---

# Drop unused exports in hidden-mmr, rating-elo, online-ladder

## Problem

TODO

## Proposed fix

TODO

## Test

TODO

Done: removed `export` from MMR_PROVISIONAL_GAMES, PAIR_WINDOW_PER_SECOND, HiddenMmr, RATING_K, SEASON_RESET_PERCENT, LadderRecorder (no outside uses; tsc -b clean).
