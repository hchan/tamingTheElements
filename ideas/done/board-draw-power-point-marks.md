---
status: done
added: 2026-12-10
---

# Board draw: power point marks

`DrawState` in `src/game/app/board-draw.ts` takes optional `points` (local `DrawPoint` type: x, y, element). Each becomes a `point` DrawItem coloured `BAND_COLORS[element]`, emitted after cells and before pieces so pieces, targets and the cursor stay on top. No `points` gives the same list as before. Tests in `board-draw.test.ts`.
