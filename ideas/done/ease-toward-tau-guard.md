---
status: done
added: 2026-12-01
---

# easeToward guards zero tau and non-finite dt

## Problem

easeToward gave NaN with tauMs 0 and dtMs 0, and with non-finite dt.

## Proposed fix

Return target when tau is not > 0; return shown when dt is not finite.

## Test

src/game/hud/avoid-rects.test.ts covers both cases.
