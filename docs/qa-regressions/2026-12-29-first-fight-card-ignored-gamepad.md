---
date: 2026-12-29
report: "The first-fight help card left at a key or click, but stayed over the fight while a gamepad player moved and pressed buttons (found by a review of the card)"
cause: "The card listened for key and pointer events only, and a gamepad sends neither (idea [first-fight-help-card-1229](../../ideas/done/first-fight-help-card-1229.md))"
test: "`src/game/app/first-run-hint-pad.dom.test.ts`"
screenshot: "none"
---

One review-found defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
