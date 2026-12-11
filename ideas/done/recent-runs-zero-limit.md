---
status: done
priority: low
added: 2026-12-08
---

# recentRuns zero limit

`recentRuns(rle, tick, limit)` in src/game/app/input-display.ts ends with `spans.slice(-limit).reverse()`; with limit 0, `slice(-0)` returns every span. A limit of 0 or less (or non-finite) must return [].
