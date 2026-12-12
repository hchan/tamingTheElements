---
status: done
added: 2026-12-12
priority: medium
sim: no
---

# Board toggle on the Versus and World Tour screens

Slice F follow-ups 1 and 2 of [../brainstorm/archon-board-layer.md](../brainstorm/archon-board-layer.md) (design: docs/design/archon-board.md). Renders the `boardMenuOption` toggle (src/game/app/board-menu-option.ts) behind the off-by-default `boardMenu` flag.

## Progress

- 2026-12-12: `src/ui/screens/board-toggle.ts` (checkbox row, existing classes); `PickValues.board`; Versus and World Tour pickers take `boardOption`; callers in src/game/app pass `boardMenuOption(getUiFlags(...))`. DOM tests in board-toggle.dom.test.ts.
- 2026-12-12: routing done (follow-up 3): board-run-routing (ideas/done/board-run-routing.md); the Board value now opens the Board scene from Versus and World Tour.
