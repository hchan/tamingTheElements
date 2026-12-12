---
status: done
added: 2026-12-10
---

# Power points wired into the board turn change

Slice of [archon-power-points](../brainstorm/archon-power-points.md), follows [power-points-turn-perks](power-points-turn-perks.md).

`BoardState` gets two optional fields, absent by default (flag off, behaviour unchanged): `turnStart` (hook) and `reachBonus` (per side). `endTurn` in `src/core/board/board.ts` calls the hook after the normal heal for the side starting its turn and stores the result; `legalMoves` adds the side's `reachBonus` to its reach. `enablePowerPoints(state, points)` in `power-points.ts` sets the hook to `applyTurnStartPerks`, so board.ts has no runtime import of power-points (no cycle). The board is not part of the 50 Hz sim hash; no sim change.

Tests in `power-points.test.ts`: off leaves hp and reach alone; on heals the piece on a water point and gives +1 reach after fire. Failed with the board.ts change reverted (`expected 50 to be 60`).

Left open: nothing sets the flag in a real run (board-run, AI, UI), perk display, and the reach bonus lasts until the owner's next turn start only because it is reset per turn.
