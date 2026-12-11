---
status: done
priority: low
added: 2026-12-08
---

# ability-usage: safe-integer guard on --seeds and --seed

parseSeeds and parseUsageArgs accept unsafe/Infinity digit strings; add Number.isSafeInteger.
