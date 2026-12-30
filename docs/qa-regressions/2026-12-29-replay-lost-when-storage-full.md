---
date: 2026-12-29
report: "With storage full, the newest fight was not saved although dropping the oldest replay would have made room"
cause: "The store added before it trimmed (idea [replay-kept-when-storage-full-and-cheats-1229](../../ideas/done/replay-kept-when-storage-full-and-cheats-1229.md))"
test: "`src/game/platform/storage/replay-store.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
