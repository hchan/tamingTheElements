---
date: 2026-12-30
report: "With storage full and the device clock moved back, the game started with old keys and display settings"
cause: "The start-up applied the database save only when its time stamp was later than the localStorage copy's (idea [start-up-keeps-old-settings-after-clock-moved-back-1230](../../ideas/done/start-up-keeps-old-settings-after-clock-moved-back-1230.md))"
test: "`src/game/app/main-stale-mirror.dom.test.ts`"
screenshot: "none"
---

Found by a test of the start-up (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
