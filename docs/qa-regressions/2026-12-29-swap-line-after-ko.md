---
date: 2026-12-29
report: "Pressing Swap at the K.O. said the round had not started, or that the hero could not tag right now"
cause: "The swap refusal lines did not look at the round phase (idea [swap-line-after-ko-1229](../../ideas/done/swap-line-after-ko-1229.md))"
test: "`src/game/scenes/swap-after-ko.dom.test.ts`"
screenshot: "none"
---

Found by a fault hunt (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
