---
status: done
added: 2026-12-01
---

# lingerIntervalMs non-finite

## Problem

`Math.max(100, NaN)` is NaN, so `setInterval(fn, NaN)` fires about every 1 ms and floods the relay (budget 150 frames/s); Infinity also breaks the interval.

## Proposed fix

Return LINGER_MIN_MS when batchEvery is not finite.

## Test

src/game/net/linger.test.ts: NaN, Infinity, -3 give the floor.
