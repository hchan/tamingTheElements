---
date: 2026-12-30
report: "With storage full, a save held only in localStorage could not be loaded or exported"
cause: "The load failed when it could not first copy that save into the database (idea [save-load-when-database-full-1230](../../ideas/done/save-load-when-database-full-1230.md))"
test: "`src/game/platform/storage/idb-full-load.test.ts`"
screenshot: "none"
---

Found by a test on the save store (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
