---
date: 2026-12-29
report: "On a 1280x720 window the Training page scrolled about 42 px once the input history was full, with the Motion line on the bottom edge"
cause: "The arena height left room for the rows under it only while the input history was short (idea [training-and-online-fit-leftovers-1229](../../ideas/in-progress/training-and-online-fit-leftovers-1229.md))"
test: "`tests/repo/training-fit-720-css.test.ts`, `tests/e2e/training-panel.spec.ts`"
screenshot: "none"
---

Found by measuring (not owner-reported). The new layout is not yet checked in a browser: both PC runs were held behind a full run.
