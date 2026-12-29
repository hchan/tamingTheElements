---
date: 2026-12-29
report: "A saved Board game would be thrown away whole if a later release lowered a hero's maximum life below what a piece had saved"
cause: "The save reader rejected any piece with more life than its hero's present maximum; it now cuts that piece to the maximum (idea [rare-match-ends-1229](../../ideas/done/rare-match-ends-1229.md))"
test: "`src/game/app/board-run.test.ts`"
screenshot: "none"
---

One defect found by review (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
