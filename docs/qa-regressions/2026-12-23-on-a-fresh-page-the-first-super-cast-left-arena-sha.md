---
date: 2026-12-23
report: "On a fresh page the first super cast left `arena.shaking()` true for over 10 s (the first-cast shake check in arcade-super.spec.ts went red; the reduced-motion revert aa4cd85 was the stopgap)"
cause: "Phaser ends a camera shake only from the frame deltas fed to the camera, so a throttled or stalled loop never finished it; now a wall-clock hard end (`guardShake`, duration plus 1 s) resets it (idea [arcade-super-first-shake-stall-1223](../../ideas/done/arcade-super-first-shake-stall-1223.md); cause unconfirmed on the PC)"
test: "`src/game/views/pose-shake.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
