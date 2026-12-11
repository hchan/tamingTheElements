---
status: done
added: 2026-12-10
sim: no (board layer, no SIM_VERSION change) | size: small
priority: medium
---

# Board cursor model (archon-board slice D, pure part)

Parent: [archon-board-layer](../brainstorm/archon-board-layer.md); design: [docs/design/archon-board.md](../../docs/design/archon-board.md), slice D "Unit for cursor and focus".

Built `src/game/app/board-cursor.ts` with `board-cursor.test.ts`: immutable `BoardCursor`, `moveCursor` (8-way, clamped to `BOARD_SIZE`), `select` (side to move only, targets from `legalMoves`), `confirm` (returns a `Move` only for a listed target, re-checked against `legalMoves`), `cancel`, and `dirFromKeys` / `dirFromPad` mapping to the same `BoardDir` values. No Phaser or DOM; the board screen is still to build.
