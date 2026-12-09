---
status: done
added: 2026-12-01
---

# Banner clear ease NaN recovery

## Problem

`easeClear` in src/game/hud/banner-clear.ts: once `current` is NaN, `next` is NaN and `Math.abs(NaN - target) < 0.01` is false, so the banner alpha stays NaN forever.

## Proposed fix

Return `target` when `current` is not finite.

## Test

`easeClear(NaN, false)` is 1, `easeClear(NaN, true)` is BANNER_CLEAR_ALPHA; normal easing unchanged.
