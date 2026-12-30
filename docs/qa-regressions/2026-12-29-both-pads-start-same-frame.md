---
date: 2026-12-29
report: "Both players pressing Start at the same moment did not pause the fight"
cause: "Both pads are polled in one frame and each toggled the pause (idea [both-pads-start-same-frame-1229](../../ideas/done/both-pads-start-same-frame-1229.md))"
test: "`src/game/scenes/arena-input-both-start.test.ts`"
screenshot: "none"
---

Found by code reading and a failing test (not owner-reported).
