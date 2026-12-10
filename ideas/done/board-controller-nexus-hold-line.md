---
status: done
added: 2026-12-10
---

# Board controller nexus-hold line

`boardInput` (`src/game/app/board-controller.ts`) now appends the `nexus-hold` announcer line ("Nexus held for 1 turn of 3.") after the step line when the run has not ended and `run.state.hold[mover.side] > 0`. It reads the mover piece's side, not `state.turn`, because `playMove` may pass the turn back. Test: `src/game/app/board-controller.test.ts` (a step onto the Nexus reads the hold line, a step elsewhere has no hold text). Reading `hold[state.turn]` instead fails it: `expected 'Fiara moves to the Nexus.' to contain 'Nexus held for 1 turn of 3.'`.

Follow-up: a tie at the round cap (winner -1) has no announcer line (`endLine` skips it).
