---
status: done
added: 2026-12-01
---

# online matchticks lenient parse

Done: `parseMatchTicks` in src/game/app/online-arena-matchticks.ts accepts only /^\d{1,9}$/ with a value above 0; online-arena.ts uses it (2026-12-01).

## Problem

The online match-ticks value was parsed leniently.

## Proposed fix

Added `parseMatchTicks` in src/game/app/online-arena-matchticks.ts (only 1-9 digits, value above 0) and used it in src/game/app/online-arena.ts.

## Test

src/game/app/online-arena-matchticks.test.ts.
