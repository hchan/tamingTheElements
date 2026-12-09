---
status: done
added: 2026-12-01
---

# Link quality line shows NaN or negative ms

## Problem

`linkLine(NaN)` printed "Link: good, NaN ms" and negatives printed "-5 ms".

## Proposed fix

Treat undefined, NaN, infinite and non-positive RTT as unmeasured ("Link: measuring...").

## Test

src/game/net/link-quality.test.ts covers NaN, +-Infinity, -5 and 0.

## Done

Guard added in linkLine (src/game/net/link-quality.ts).
