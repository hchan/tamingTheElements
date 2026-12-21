---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# e2e 30 min trim: hit-mark-element spec

Goal: tests/e2e/hit-mark-element.spec.ts took 135 s in the last recorded full run (tools/ci/e2e-durations.json). Cut its wall time by at least 40 % without losing coverage of a product behaviour that has no unit test: sample reduced-motion once instead of once per element (the burst element check is sim-level and already covered in full motion), and drop frames where a check is static. Part of the owner's top goal of a full e2e run of 30 min or less.
