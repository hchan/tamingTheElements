---
date: 2026-12-29
report: "After \"Replay finished\", Play and Step did nothing and said nothing (found by the after-the-Versus-fight walk)"
cause: "A finished playback ignores pause, play and step, and the viewer passed the clicks straight to it (idea [replay-list-names-heroes-1229](../../ideas/done/replay-list-names-heroes-1229.md))"
test: "`src/game/app/replay-viewer.dom.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
