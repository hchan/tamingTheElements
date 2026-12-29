---
date: 2026-12-29
report: "Online Play again pressed before the opponent reached the result screen lost the rematch and showed that you are already waiting or playing"
cause: "The rematch offer was sent while the service still counted the match as running (idea [online-early-play-again-1229](../../ideas/done/online-early-play-again-1229.md))"
test: "`src/game/app/online-quick-rematch-early.dom.test.ts`"
screenshot: "none"
---

Found by reading the code (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
