---
status: done
added: 2026-12-10
---

# Board reach preview

`src/game/app/board-reach.ts`: `reachSquares(state, x, y)` returns the squares the piece under the cursor can reach (`{ x, y, contest }`), for either side, via `legalMoves({ ...state, turn: piece.side })` filtered to that piece (read-only, `reachBonus` respected). Empty for an empty square or an ended run. Pure model for the design's "Show reach of the piece under the cursor" (R / Y key). Test: `src/game/app/board-reach.test.ts`. With the `turn` override dropped the enemy-piece test fails with `AssertionError: expected 0 to be greater than 0`.

Follow-up: an announcer reach line (board-lines.ts is owned by another builder); key and pad wiring and the draw overlay.
