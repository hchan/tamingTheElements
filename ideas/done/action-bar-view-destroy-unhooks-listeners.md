---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# ActionBarView.destroy unhooks its listeners

The existing destroy test only checks game objects. Pin that destroy() removes the scene.input pointerdown/pointermove handlers, the seven capture-phase document listeners and the long-press timer (happy-dom test `src/game/hud/action-bar-view.dom.test.ts`).
