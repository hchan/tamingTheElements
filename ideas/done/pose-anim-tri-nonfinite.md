---
status: done
added: 2026-12-01
---

# pose-anim tri non-finite

## Problem

tri(NaN) and tri(Infinity) returned NaN, so bobOffset, lungeOffset and popScale set sprite y/x/scale to NaN; bobOffset with a NaN amount did too.

## Proposed fix

Return 0 from tri for a non-finite t; treat a non-finite bob amount as 0.

## Test

src/game/views/pose-anim.test.ts: non-finite inputs give neutral values.
