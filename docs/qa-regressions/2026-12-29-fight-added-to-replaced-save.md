---
date: 2026-12-29
report: "After New game in another tab, the fight still running in the first tab added its Snagged hero to the new save"
cause: "Only Retry saving checked that the save was still the same game; the first write of a result did not (idea [fight-added-to-replaced-save-1229](../../ideas/done/fight-added-to-replaced-save-1229.md))"
test: "`src/game/app/fight-over-replaced-save.dom.test.ts`"
screenshot: "none"
---

Found by a DOM test on the fight path (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
