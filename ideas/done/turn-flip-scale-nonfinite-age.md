---
status: done
added: 2026-12-01
---

# turnFlipScale non-finite age

## Problem

`turnFlipScale(NaN)` returned NaN (both guards are false for NaN, so the arithmetic ran). Infinity and negative ages already gave 1.

## Proposed fix

Guard with `!Number.isFinite(ageMs)` returning 1 (the rest scale), consistent with negative ages. Done.

## Test

`turn-flip.test.ts` 'is 1 for a non-finite age' (NaN, Infinity, -Infinity); NaN failed before the fix.
