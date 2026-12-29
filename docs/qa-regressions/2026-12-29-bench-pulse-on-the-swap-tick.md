---
date: 2026-12-29
report: "A heal number landed on the other hero's chip when its pulse fell on the tick of a tag"
cause: "Events of a tick were placed by the bench order from before the step, but the chips are drawn from the order after it (idea [hud-pictures-left-between-rounds-1229](../../ideas/done/hud-pictures-left-between-rounds-1229.md))"
test: "`src/game/hud/bench-support-rounds.test.ts`"
screenshot: "none"
---

One defect found by review of the bench numbers (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
