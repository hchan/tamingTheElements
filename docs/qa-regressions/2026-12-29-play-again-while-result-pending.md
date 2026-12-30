---
date: 2026-12-29
report: "Play again pressed while the link was redialling searched for ever when the opponent's tab was in the background"
cause: "The join pressed during the drop was never sent and a resumed redial only noted it (idea [online-play-again-while-result-pending-1229](../../ideas/done/online-play-again-while-result-pending-1229.md))"
test: "`src/game/app/online-play-again-redial.dom.test.ts`"
screenshot: "none"
---

Found by reading the code and probing (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
