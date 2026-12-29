---
date: 2026-12-29
report: "With the graphics stopped notice over an online match, the gamepad and keys already held still moved the hidden fighter"
cause: "An online match keeps stepping under the notice, and the fight's input, the pad's Leave prompt and the join offer read the pad themselves (idea [input-under-graphics-notice-1229](../../ideas/done/input-under-graphics-notice-1229.md))"
test: "`src/game/app/graphics-notice-fight.dom.test.ts`"
screenshot: "none"
---

Found by a code hunt (not owner-reported); the loss is simulated in the test, and no browser run was made.
