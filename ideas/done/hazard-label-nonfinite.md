---
status: done
added: 2026-12-01
---

# hazardLabel prints NaNs for non-finite warnLeft

Done: 2026-12-01, hazardLabel returns the bare word for a non-finite warnLeft.

## Problem

`hazardLabel(kind, warnLeft)` in src/game/fx/hazard-look.ts gave "LAVA NaNs" for NaN and "LAVA Infinitys" for Infinity, because `Math.max(1, Math.ceil(NaN / 50))` is NaN.

## Proposed fix

For a non-finite `warnLeft` return the bare word (e.g. "LAVA"), as stun-line does for non-finite ticks. Finite values unchanged.

## Test

src/game/fx/hazard-look.test.ts: NaN, +Infinity and -Infinity give the bare word; 150 still gives "LAVA 3s".
