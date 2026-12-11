---
status: done
sim: no
size: S
added: 2026-12-08
---

# pose-cc.test.ts: use shared freshPose

`src/game/views/pose-cc.test.ts` defines a local `fresh` identical to `freshPose` in `pose-math-kit.ts`. Import `freshPose as fresh` and drop the unused `resetPose` import.
