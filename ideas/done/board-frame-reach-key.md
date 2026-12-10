---
status: done
added: 2026-12-10
---

# Board frame reach key

`board-frame.ts`: the `reach` action (R) toggles `model.showReach`; while on, `frameStep` passes `reachSquares` of the piece under the cursor to `boardDrawList`, which emits one `reach` item per square (new small kind in `board-draw.ts`, green, red for contests) after cells and before points/pieces/cursor. Empty square gives none; the flag stays on. Test: `board-frame.test.ts`.
