---
date: 2026-12-29
report: "Stepping through a replay frame by frame left every spark and damage number on screen"
cause: "A paused replay holds frame-timed effects, and Step did not release them (idea [replay-step-effects-pile-up-1229](../../ideas/done/replay-step-effects-pile-up-1229.md))"
test: "`src/game/scenes/replay-as-played.dom.test.ts`"
screenshot: "none"
---

Found by testing the viewer (not owner-reported).
