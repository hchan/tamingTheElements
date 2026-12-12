---
status: done
priority: medium
added: 2026-12-12
sim: no
size: S
---

# board-move-to-fight-e2e

Goal: archon-board-layer slice E's open e2e: one full keyboard move-to-fight round trip on ?ff=boardDemo (cursor to own piece, confirm, move onto an enemy, wait for the result card via the board-fight event, a key returns to the grid, the moved piece's cell changed), screenshot to .scratch/board-demo/.

Files: tests/e2e/board-move-to-fight.spec.ts (new)

Test: the new spec via pnpm e2e -- tests/e2e/board-move-to-fight.spec.ts (PC-routed; waits on __TTE__.settled(), no waitForTimeout).

Acceptance: spec green on the PC with the `e2e ran on:` line in the report; screenshot shows the result card then the grid.

Done 2026-12-12: tests/e2e/board-move-to-fight.spec.ts green on the PC (1 passed). Direction keys must be HELD across a frame (a Playwright tap is ignored) and the URL must not carry START's seed=7.
