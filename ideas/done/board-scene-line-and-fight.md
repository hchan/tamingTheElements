---
status: done
added: 2026-12-10
---

# Board scene line and fight

Parent: [archon-board-layer](../brainstorm/archon-board-layer.md), slice D. `Board.update` now emits `board-line` (the announcer string) and `board-fight` (`{ fight, pending }`) on the scene events when `frameStep` returns them; nothing is emitted on an idle frame. Scene not registered, no menu entry. Tests in `src/game/scenes/board-scene.dom.test.ts`.
