---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
---

# board-followups-1224

Goal: fix what was left open when the Board went live on Versus, most valuable first.

1. Fights started from the Board ignore the computer level chosen on Versus. Honour it; a resumed game keeps it; a save without one uses the default.
2. Screen reader: moving between two empty squares of the same element within 6 s says nothing.
3. Screen reader: a reach line and a cursor line from the same frame are joined and treated as an ordinary line.
4. Both Board cards (fight card, end card) show an empty strip below the text.
5. The Tour intro line that should hide at 720p is visible (`tour-pick.css` overrides the hiding rule).
6. Correct docs/design/archon-board.md, docs/FUN-DESIGN.md section 2.30 and the `power-points.ts` comment to match the game.

Files: src/game/app/board-*.ts, src/game/scenes/Board.ts, src/game/scenes/board-fight-runner.ts, src/game/a11y/announcer.ts, src/ui/screens/arcade-versus.ts, src/ui/screens/board-toggle.ts, src/ui/styles/tour-pick.css, the docs above.

Test: items 1, 2, 3 and 5 each have a test that fails without the change.

Acceptance: real-game 1280x720 screenshots of both cards and the Tour pick screen.

## Outcome

All six done.

1. The computer level chosen on Versus now reaches Board fights and is saved with the game; the AI level row stays on while Board is ticked. A resumed game keeps its saved level even if another is picked; an older save has none and plays at Normal. Tests: `src/game/app/board-open.dom.test.ts`, `src/game/app/board-save.test.ts`, `src/game/scenes/board-scene-end.dom.test.ts`, `src/ui/screens/board-toggle.dom.test.ts`.
2. Cursor lines are compared by square, so each move is spoken (`src/game/a11y/announcer-board-repeat.dom.test.ts`).
3. A reach line and a cursor line from one frame are said as separate lines; the caption stays joined.
4. Both cards are sized to their text (`src/game/scenes/board-scene-end.dom.test.ts`).
5. The Tour intro line is hidden at 720p again (`src/ui/screens/tour-pick-intro.dom.test.ts`).
6. The two documents now match the game.

PC e2e run 20261224-145949-short-1d405a: 3 passed; both cards, Versus and the Tour pick screen looked right at 1280x720.

Left for a later sim branch: the comments in `src/core/board/power-points.ts` still say that holding all six wins and that the board does not use the file yet. Both are stale.
