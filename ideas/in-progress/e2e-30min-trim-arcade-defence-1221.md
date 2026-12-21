---
status: in-progress
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/arcade-defence.spec.ts by 30% or more (e2e 30 min target)

Five tests, 52 s corrected wall share in the nightly; the test at line 154 hit a goto timeout in a loaded run. Cut wall time by 30% or more without dropping an assertion (batch per-tick loops, fewer rAF waits, shorter fixed waits). Keep only if green and measured.
