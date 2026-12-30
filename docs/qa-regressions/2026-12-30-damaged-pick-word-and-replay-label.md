---
date: 2026-12-30
report: "A damaged stored word left a dropdown blank, and a damaged saved replay showed NaN in its list label"
cause: "Stored words and numbers were shown without a range check ([idea](../../ideas/done/damaged-pick-word-and-replay-label-1230.md))"
test: "src/game/app/damaged-pick-word.dom.test.ts, src/game/app/damaged-replay-label.dom.test.ts"
screenshot: "none"
---

Found by seeded damage of the stored values; the table in docs/QA-REGRESSIONS.md is generated from these files.
