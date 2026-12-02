---
status: in-progress
added: 2026-12-02
sim: no
size: S
---

# Keys-hint e2e: assert against the real HUD bar rects

## Problem

tests/e2e/arcade-local.spec.ts checks the keys hint against a guessed HUD box (the top 100 of 720 logical px) instead of the real bars.

## Proposed fix

Read `window.__TTE__.hudBars()` and scale each life and super rect to CSS px (canvas.height / 720, centred x offset, as the action-slot check does); assert no intersection with the hint box at each viewport. One small pure intersect helper.

## Test

tests/e2e/arcade-local.spec.ts, the HINT_SIZES loop, including smallest 1280x720.
