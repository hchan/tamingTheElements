---
status: idea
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
