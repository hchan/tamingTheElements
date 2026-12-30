---
date: 2026-12-29
report: "Pausing just after a knockout let the camera punch-in play out behind the pause menu, so it was gone on Resume"
cause: "The punch clock in the pan camera advanced on every frame, paused or not (idea [ko-punch-holds-under-pause](../../ideas/done/ko-punch-holds-under-pause.md))"
test: "`src/game/fx/arena-pan-pause.dom.test.ts`"
screenshot: "none"
---

One defect found by review (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
