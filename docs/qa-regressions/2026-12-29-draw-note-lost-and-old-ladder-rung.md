---
date: 2026-12-29
report: "After a reload the card of a drawn tour fight did not say it was a draw, and an open Challenges card kept the old Ladder rung after another tab climbed"
cause: "The saved run did not record a draw, and the card read the rung only when drawn (idea [tour-draw-note-and-ladder-rung-1229](../../ideas/done/tour-draw-note-and-ladder-rung-1229.md))"
test: "`src/game/app/tour-two-tabs.dom.test.ts`"
screenshot: "`docs/qa/tour-drawn-card-1229.png`"
---

Found by looking (not owner-reported).
