---
status: done
added: 2026-12-08
sim: no
size: S
---

# pose-layer.ts under 350 lines

Follow-up of pose-layer-hit-confirm-split (done): the hit-confirm extraction took src/game/views/pose-layer.ts from 392 to 376 lines, under the 500 cap but short of the 350 target. Extract one more block (for example the start/clear bookkeeping) into its own module with a unit test; no behaviour change.

## Result

Target: under 350 lines. Actual: src/game/views/pose-layer.ts 376 -> 348 lines. Extracted src/game/views/pose-layer-finish.ts (placePose, proceduralIdle, afterimages, liftShadow) with a unit test; no behaviour change.
