---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---
# e2e-30min-trim-hero-portrait-shot-1221

Owner top priority: a full e2e run of 30 min or less. Cut the wall time of tests/e2e/hero-portrait-shot.spec.ts by at least 30 % (tools/ci/e2e-durations.json says 125 s, stale) without losing coverage of product behaviour that has no unit test. Measure on the PC before and after with the same command; keep 1 frame wait where state updates only on a rendered frame.
