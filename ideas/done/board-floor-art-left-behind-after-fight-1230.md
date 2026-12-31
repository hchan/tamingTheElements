---
status: done
added: 2026-12-30
priority: high
size: S
sim: no
class: bug
---

# After a Board fight on a wide window the pieces sit off their squares

## Goal

The Arena widens the game to a wide window and leaves it wide. Back on the Board the grid and pieces were redrawn at the
new width, but the floor art and panels were not: under the result card they were offset, and under the end card for good.

## Outcome

The repaint behind a card lays the art out first. Test: `src/game/scenes/board-wide-after-fight.dom.test.ts`
(failed before the fix). No browser run.

## Files

- `src/game/scenes/Board.ts`
