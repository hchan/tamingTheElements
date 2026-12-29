---
date: 2026-12-29
report: "On a 1280x720 window the Training page's Next drill button and Back link were below the fold (1366x768 too)"
cause: "The options panel started under the heading and Back had its own row under the keys display, so later rows (Next drill) pushed the page past the window (idea [screens-fit-720-1229](../../ideas/done/screens-fit-720-1229.md))"
test: "`tests/repo/training-fit-720-css.test.ts`, `tests/e2e/training-panel.spec.ts`"
screenshot: "none"
---

Found by measuring the screens after the Replay Viewer did not fit (not owner-reported).
