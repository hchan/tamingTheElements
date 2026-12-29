---
date: 2026-12-29
report: "Online, a time-over round called for the wrong side on a prediction was never called again for the right one"
cause: "The corrected result has the same event id as the predicted one, and neither the repeat filter nor the banner looked at the winner (idea [online-cues-all-kinds-1229](../../ideas/done/online-cues-all-kinds-1229.md))"
test: "`src/game/net/play-once.test.ts`, `src/game/fx/late-events.test.ts`"
screenshot: "none"
---

Found by a headless rollback check (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
