---
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Halve the stage-hazards-rest and hazard-foe-overlap e2e time

Owner priority: full e2e 15-30 min. tools/ci/e2e-durations.json lists stage-hazards-rest.spec.ts at 150 s (3 tests) and
hazard-foe-overlap.spec.ts at 119 s (2 tests). Measure on the PC, cut at least half without losing coverage.
