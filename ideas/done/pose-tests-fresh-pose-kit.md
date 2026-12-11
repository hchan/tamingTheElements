---
status: done
sim: no
size: S
added: 2026-12-08
---

# Shared freshPose() for pose tests

Several view tests copy `const fresh = (): Pose => resetPose({ sx: 1, sy: 1, rot: 0, ox: 0, oy: 0, alpha: 1 })`. Export `freshPose()` from `src/game/views/pose-math-kit.ts` (imports only `./pose-math`) and adopt it in pose-math.test.ts and pose-anim.test.ts.
