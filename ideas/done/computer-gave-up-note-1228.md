---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: visual
---
# The result says when the computer gave up

## Goal

When a computer opponent gives up, the fight stops at once and the result screen shows a plain win. Nothing says why, so it
looks like a fault. Say it in plain words on the result (one short line, for example "Rokcore gave up."), and to screen readers.

## Files

- `src/game/app/gave-up-note.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/app/arcade-results-view.ts`
- `src/game/app/board-result-card.ts`
- `src/game/app/tour.ts`
- `src/game/scenes/Board.ts`
- `src/game/scenes/board-fight-runner.ts`
- `src/game/app/ai-concede-match.test.ts`
- `src/game/app/ai-concede.test.ts`
- `src/game/app/tour.fight-wiring.dom.test.ts`
- `src/game/scenes/board-scene-arena.dom.test.ts`
- `docs/qa/computer-gave-up-1228.png`
- `src/game/app/ai-concede-reading.ts`
- `src/game/app/ai-concede-reading.test.ts`
- `ideas/done/computer-gives-up-at-the-right-time-1228.md`

## Acceptance

- Versus: a win because the computer gave up says so; a knockout, a win on time and an Online result do not.
- World Tour, Daily, Ladder and Survival either say it as well or have a written reason why not.
- A test drives the real give-up path to the result and fails without the change.
- One real-game picture of the result screen, readable at 1280x720.

## Outcome

The line is "The computer gave up.", true for one foe and for a whole team, in a status region that fills after it is on the page.
Versus shows it under the result word. A World Tour fight shows it on the stage card or Bonus Stage, Daily and Ladder lead their
result note with it, and a Board contest puts it on the result card and the spoken line. Survival has no result screen between
rounds, so the next fight shows "The computer gave up the last round." in the corner for five seconds. Online never shows it:
it has no computer give-up and uses its own result screens. A knockout, a win on time and a player giving up do not show it.

The test of the real give-up path is `src/game/app/ai-concede-match.test.ts`; the other modes are covered by
`src/game/app/tour.fight-wiring.dom.test.ts` and `src/game/scenes/board-scene-arena.dom.test.ts`. The picture
`docs/qa/computer-gave-up-1228.png` is a Versus give-up in the real game, reached with the test hooks (round 1 by a forced super,
round 2 by holding the foe at 1 life until the computer gave up by itself).

Unproven: no real screen reader was tried; the World Tour card, the Survival corner line and the Board card were not pictured;
on the last World Tour stage the line is on the Bonus Stage only.
