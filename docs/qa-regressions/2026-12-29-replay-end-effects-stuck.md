---
date: 2026-12-29
report: "A watched replay kept the last hit's effects frozen on screen after it finished"
cause: "Playback paused the loop at the end without marking the fight as over, so effects held as under Pause (idea [replay-end-effects-freeze-1229](../../ideas/done/replay-end-effects-freeze-1229.md))"
test: "`src/game/scenes/replay-end-effects.dom.test.ts`"
screenshot: "none"
---

One defect found by a review of replay watching (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
