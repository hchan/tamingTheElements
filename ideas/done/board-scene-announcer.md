---
status: done
added: 2026-12-10
---

# Board scene announcer

Parent: [archon-board-layer](../brainstorm/archon-board-layer.md), slice D. `Board.create` listens for its own `board-line` event, sends the line to an `Announcer` (live region) and shows it in a Phaser Text caption; `shutdown` removes the listener and destroys the Text and live region. Scene still unregistered. Test: `board-scene-announce.dom.test.ts`.
