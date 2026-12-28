---
status: done
added: 2026-12-28
priority: medium
class: bug
---

# A drawn or lost fight against the computer now says what happened and why

Follow a loss, a draw, a double knockout and a time-out through every mode and fix what a player would notice.

## Findings

1. A drawn fight counts as a defeat in World Tour, Survival, the Ladder and the Daily Challenge (on purpose: only a win
   counts). The arena said DRAW, then a continue was spent, a rung was lost or the run ended, and nothing said why.
2. A Ladder loss on the lowest rung of a tier said "Held your tier.", which read as praise for a loss.
3. The World Tour Game Over card guessed: "no continues were left or you gave up".

## Outcome

- The result now says "The fight was a draw, and a draw counts as a defeat." A Ladder loss that costs no rung says so. The
  Game Over card names the one reason that applies.
- Tests, which failed before the change: `src/game/app/tour-losing-1228.dom.test.ts`, with the draw case in
  `src/game/app/ladder-whole-climb-1228.dom.test.ts`. Not seen in a real browser.
- The draw line is not saved (the save shape is unchanged), so a player who leaves during the result and returns does not
  see it again.
- Left alone: "See results" on a finished tour opens the last defeat card, whose own "See results" opens Game Over. Three
  tests keep that on purpose ("a reload between the defeat and the answer keeps the defeat").
- Left alone: Versus titles for a loss or draw, the retry after a defeat (same team and stage), the Bonus Stage, drills and
  the tutorial were true as they stood.

## Files

- `src/game/app/arcade-survival.ts`
- `src/game/app/gave-up-note.ts`
- `src/game/app/tour-cards.ts`
- `src/game/app/tour-challenges.ts`
- `src/game/app/tour.ts`
- `src/game/app/tour-losing-1228.dom.test.ts`
- `src/game/app/ladder-whole-climb-1228.dom.test.ts`
- `src/game/app/tour.fight-wiring.dom.test.ts`
- `src/game/app/survival-whole-run.dom.test.ts`
