---
status: done
added: 2026-12-02
sim: no
size: S
---

# Split pose-layer.ts

## Problem

`src/game/views/pose-layer.ts` is 450 lines, over the keep-files-small target. Per-character walk tracking, the Arcade pose stack and the nearest-caster search are pure functions of the slot arrays and the clock, but live inside the `PoseLayer` class.

## Proposed fix

Move those three into a sibling module `pose-layer-steps.ts` (`trackWalk`, `arcadePose`, `nearestCasterSlot`) as free functions over `PoseSlots`, `PoseClock`, `PoseMelee` and `FrameCtx`. `PoseLayer` calls them; its public exports stay unchanged. No visual change, no character-view files touched.

## Test

Unit test `tests/game/views/pose-layer-steps.test.ts` covering the walk edge and phase settle, the guard squash and the nearest-caster choice, with a mutation check. Existing pose-layer tests stay green.
