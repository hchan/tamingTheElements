---
date: 2026-12-29
report: "In Training, toggling Hitboxes, Input display or Infinite meter made the Guard after hit dummy stop guarding"
cause: "The panel re-sent the dummy mode on every change and the dummy forgot it had been hit (idea [training-toggle-drops-dummy-guard](../../ideas/done/training-toggle-drops-dummy-guard.md))"
test: "`src/game/app/training-guard-memory.dom.test.ts`"
screenshot: "none"
---

One defect found by reading the code; the table in docs/QA-REGRESSIONS.md is generated from these files.
