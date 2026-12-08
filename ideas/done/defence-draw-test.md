---
status: done
added: 2026-11-29
sim: no
size: S
---
# Test for src/game/fx/defence-draw.ts

`git grep defence-draw` finds only defence-view.ts importing it; no test does. Add `src/game/fx/defence-draw.test.ts` with a recording fake Graphics asserting the draw calls of the spark and ring pools, trail dots, shield, guard bar and cues, root rope, dash slots and the locator. No production changes.
