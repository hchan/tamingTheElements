---
date: 2026-12-29
report: "An Online fight the opponent's game never started timed out with no winner and still lowered the player's rating"
cause: "Every no-winner timeout was recorded as a draw (idea [online-never-started-fight-no-draw-1229](../../ideas/done/online-never-started-fight-no-draw-1229.md))"
test: "`src/game/app/online-quick-record.idb.test.ts`"
screenshot: "none"
---

Found by reading the code and probing (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
