---
date: 2026-12-29
report: "Clicking an action box while its key was held on the keyboard made the hero let go of the action"
cause: "The box sent a key-up for a key the player was still holding (idea [touch-box-click-drops-held-key-1229](../../ideas/done/touch-box-click-drops-held-key-1229.md))"
test: "`src/game/app/touch-controls.dom.test.ts`"
screenshot: "none"
---

One defect found by review (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
