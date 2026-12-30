---
date: 2026-12-29
report: "Play again after an Online match showed The queue is full or you are already playing, or searched for ever, while the opponent's tab was in the background"
cause: "The service holds a match until both results are in; the client queued on the same connection (idea [online-play-again-while-result-pending-1229](../../ideas/done/online-play-again-while-result-pending-1229.md))"
test: "`src/game/app/online-play-again-redial.dom.test.ts`"
screenshot: "none"
---

Found by reading the code and probing (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
