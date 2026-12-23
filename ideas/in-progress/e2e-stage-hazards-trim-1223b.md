---
title: Trim tests/e2e/stage-hazards.spec.ts (second look)
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: process
---

e2e-durations.json says 274 s for 4 tests; the spec holds one fire test whose body is tests/e2e/support/stage-hazard-cases.ts (off limits). Measure, cut if safe, else close NO-GO and refresh the stale duration entry.
