---
date: 2026-12-30
report: "A save imported or started in another tab while the New game intro played was written over when the intro ended"
cause: "New game asked only before the intro, not again at the write (idea [new-game-intro-over-other-tab-1230](../../ideas/done/new-game-intro-over-other-tab-1230.md))"
test: "`src/game/app/new-game-asks.dom.test.ts`"
screenshot: "none"
---

Found by a DOM test (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
