---
date: 2026-12-29
report: "A save database that failed to open left every load and save failing with no word at start-up"
cause: "Only refusals that switch to localStorage or memory, and a damaged save, raised a notice; other open errors were retried silently (idea [save-open-fault-told-1229](../../ideas/done/save-open-fault-told-1229.md))"
test: "`src/game/app/save-open-fails-told.dom.test.ts`"
screenshot: "none"
---

Found by a DOM test on the save store (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
