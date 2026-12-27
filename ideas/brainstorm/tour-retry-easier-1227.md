---
status: idea
added: 2026-12-27
priority: high
sim: no
size: S
---
# A Continue in World Tour makes the fight it replays easier

## Problem

World Tour has a cliff between stage 3 (the last Easy stage) and stage 4 (the first Normal stage). Measured with bots in
[tour-survival-difficulty-recheck-1227](../done/tour-survival-difficulty-recheck-1227.md), 96 fights per stage: the masher bot wins 86 at
stage 3 and 5 at stage 4, the Easy bot 45 and 0. A Continue (3 per run) only replays the same fight with another seed, so a weaker
player meets a wall. Keep the first try of every stage as it is and let each Continue ease the fight it replays, and say so on the defeat
card and the stage card. Survival is not changed.

## Files

- src/game/app/tour-model.ts, src/game/app/tour-match.ts, src/game/app/tour-cards.ts
- tools/sim/tour-real-fights-cli.ts, tools/sim/tour-real-fights.ts (measure a retry)
- docs/FUN-DESIGN.md section 2.18

## Test

Failing unit and dom tests in the tour-model, tour-match and tour-cards test files: the eased fight per retry, a save that keeps the
retries of the stage, old saves still loading, and the words on both cards.

## Acceptance

At stage 4 the masher bot wins clearly more on retries than 5 of 96; no stage becomes automatic for it at the first try; first-try fights
are unchanged; the player is told in plain words that the retry is easier; no sim change.
