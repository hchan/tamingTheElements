---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# e2e 30 min trim: hit-mark-element spec

Goal: tests/e2e/hit-mark-element.spec.ts took 135 s in the last recorded full run (tools/ci/e2e-durations.json). Cut its wall time by at least 40 % without losing coverage of a product behaviour that has no unit test: sample reduced-motion once instead of once per element (the burst element check is sim-level and already covered in full motion), and drop frames where a check is static. Part of the owner's top goal of a full e2e run of 30 min or less.

## Outcome

Reduced motion is now sampled once (fire) instead of once per element (4 -> 1 tests; the full-motion cases still run all four elements). Measured on the PC short lane (loaded host, summed per-test time): before 284.5 s (8 tests, wall 4m54s), after 197.6 s (5 tests, wall 3m26s), a 30.5 % cut. Did not reach 40 % without dropping full-motion element coverage, so stopped there. Spec: tests/e2e/hit-mark-element.spec.ts.
