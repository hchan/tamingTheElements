---
status: done
added: 2026-11-29
---

# mountTerrainView is still 223 lines (limit 120)

The redo split (commit 352c3cc4d) took `mountTerrainView` in src/game/fx/terrain-view.ts from 338 to 223 lines; eslint still flags it, so its
tools/ci/size-grandfather.json entry stays. Next slice: pull the `draw` closure and setup state into a context object, then drop the grandfather entry.
Verify with the dom tests (830 passed) and a real-game terrain screenshot.
