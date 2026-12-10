---
status: done
added: 2026-12-01
---

# shimmer non-finite tick

## Problem

A NaN tick made shimmerAlpha return NaN (sprite alpha NaN), and shimmerEndFlash(NaN) returned NaN because both range comparisons are false.

## Proposed fix

shimmerAlpha returns SHIMMER_STEADY for a non-finite tick; shimmerEndFlash returns 0 unless age >= 0 and below SHIMMER_FLASH_TICKS.

## Test

src/game/views/shimmer.test.ts: NaN/Infinity cases (failed before the fix).
