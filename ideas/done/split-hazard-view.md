---
status: done
added: 2026-12-02
sim: no
size: S
---

# split-hazard-view

## Problem

`src/game/fx/hazard-view.ts` was 412 lines, mixing the mount/draw loop with low-level mark painters (chevrons, edge arrows, countdown bar). Owner rule: keep files small.

## Proposed fix

Move the pure-draw mark helpers (`chevrons`, `vChevrons`, `rockChevrons`, `edgeChevron`, `edgeArrows`, `tideCountdown`, `Gfx`) into `src/game/fx/hazard-marks.ts`. Public exports of `hazard-view.ts` stay unchanged. No visual change.

## Test

`src/game/fx/hazard-marks.test.ts` drives each helper with a recording fake Graphics and checks mark counts, passes and geometry; existing `hazard-view.test.ts` must still pass.
