---
status: done
added: 2026-12-01
---

# FPS overlay repaints every frame after the window fills

## Problem

`deltas.length % 10 === 0` is always true once the 120-entry window is full (shift keeps length at 120), so the overlay repaints every frame after about 2 s.

## Proposed fix

Separate frame counter; repaint when `frames % 10 === 0`. Displayed value unchanged.

## Test

fps-overlay.dom.test.ts drives 150 frames and expects 3 paints in frames 121-150 (30 before the fix).
