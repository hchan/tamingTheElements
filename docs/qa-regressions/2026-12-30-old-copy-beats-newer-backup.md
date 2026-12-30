---
date: 2026-12-30
report: "With storage full, the clock moved back and the database save damaged, an old copy replaced newer progress"
cause: "The localStorage copy and the backups were compared by time stamp alone (idea [old-copy-beats-newer-backup-after-clock-moved-back-1230](../../ideas/done/old-copy-beats-newer-backup-after-clock-moved-back-1230.md))"
test: "`src/game/platform/storage/idb-mirror-fallback.test.ts`"
screenshot: "none"
---

Found by walking the stored copies through the load code (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
