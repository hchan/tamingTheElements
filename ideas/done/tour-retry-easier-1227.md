---
status: done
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

## Outcome

Built: each continue spent on a stage gives "You up" and lowers the opponent one AI level (never below Easy); the next stage starts
unchanged (`easedStage` in src/game/app/tour-model.ts, run field `retries`). The defeat card says what Continue changes and the stage card
marks an eased retry. No sim change, no new handicap numbers. Tests: src/game/app/tour-model.test.ts, tour-match.test.ts,
tour-cards.dom.test.ts.

Tried first and rejected: "You up" alone on the first continue, one level down only from the second. Against Normal it barely helped weak
bots (masher won 4, 4, 2, 3 and 1 of 96 at stages 5 to 9 on the second try), so the first continue was wasted there.

Wins out of 96 fights per cell (measured on the Mac, 24 teams x 4 seeds, tools/sim/tour-real-fights). Stages 4, 5, 6, 7, 8, 9:

| Bot | First try | Second try | Third try |
|---|---|---|---|
| masher | 5 0 0 0 0 0 | 92 93 90 93 88 0 | 92 92 79 93 89 96 |
| easy | 0 0 0 0 0 0 | 80 88 84 83 79 0 | 86 82 87 83 84 82 |
| hard | 93 61 56 46 48 61 | 95 95 95 96 96 88 | 95 96 95 96 96 96 |

The first-try row equals the numbers measured before this change.

Whole tours with continues, runs out of 96 that clear stage 1 to 9:

| Bot | Before | After |
|---|---|---|
| masher | 82 74 72 15 0 0 0 0 0 | 93 92 88 84 76 55 4 0 0 |
| easy | 72 57 36 1 0 0 0 0 0 | 88 88 79 61 41 14 0 0 0 |
| hard | 96 96 96 96 81 71 56 46 41 | 96 96 96 96 96 96 96 88 81 |

Runs that pass stage 4: masher 15 to 84 of 96, easy 1 to 61, hard 96 to 96.

Still open: weak bots stop at stages 7 to 9, because a run has 3 continues in total. The Void is still a wall on the second try (Normal
with "You up") for them. A strong player now finishes far more often (81 of 96 against 41), which is the price of easing every retry.

Not tested: no person has played it; no browser run and no screenshot of the two cards (tests/e2e/tour.spec.ts,
tour-map-regions.spec.ts and tour-result-screens-fit-viewport.spec.ts touch them). A save written before this change starts its current
stage as a first try. Survival is unchanged.
