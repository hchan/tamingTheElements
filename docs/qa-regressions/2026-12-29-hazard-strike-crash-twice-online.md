---
date: 2026-12-29
report: "Online, the arena hazard's strike crash could sound twice for one strike"
cause: "A rollback that moved the strike to another tick was not treated as the same one-off (idea [online-hazard-strike-once-1229](../../ideas/done/online-hazard-strike-once-1229.md))"
test: "`src/game/net/play-once.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
