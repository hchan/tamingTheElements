---
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Trim tests/e2e/move-backward.spec.ts

Owner goal: full e2e at most 30 min. Cut the move-backward spec by 40% or more while keeping every assertion
(blind sim reads instead of two-rAF waits, one evaluate for many ticks).
