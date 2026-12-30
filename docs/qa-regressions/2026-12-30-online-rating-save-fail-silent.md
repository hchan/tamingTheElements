---
date: 2026-12-30
report: "A ranked Online result that could not be saved was dropped from the rating with nothing said"
cause: "The ladder recorder treated a failed read or write as nothing to show (idea [online-rating-save-fail-silent-1230](../../ideas/done/online-rating-save-fail-silent-1230.md))"
test: "`src/game/app/online-ladder-save-fails.dom.test.ts`"
screenshot: "none"
---

Found by a DOM test with a refused IndexedDB write (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
