---
date: 2026-12-29
report: "A hero knocked to the left had its speed lines in front of it: they were drawn on the left whichever way it flew"
cause: "The knocked-back overlay ignored the direction of travel; it now takes it from the hero's movement on the last tick (idea [knockback-marks-direction-1229](../../ideas/done/knockback-marks-direction-1229.md))"
test: "`src/game/fx/cc-flung-marks.test.ts`"
screenshot: "none"
---

One defect found by a picture check (not owner-reported); the table in docs/QA-REGRESSIONS.md is generated from these files.
