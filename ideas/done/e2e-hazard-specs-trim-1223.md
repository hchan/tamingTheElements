---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: chore
---

# Halve the stage-hazards-rest and hazard-foe-overlap e2e time

Owner priority: full e2e 15-30 min. tools/ci/e2e-durations.json lists stage-hazards-rest.spec.ts at 150 s (3 tests) and
hazard-foe-overlap.spec.ts at 119 s (2 tests). Measure on the PC, cut at least half without losing coverage.

## Outcome

Cause: each hazard poll waited two animation frames (about 1 s under SwiftShader), 32 polls per test at a 10-tick stride. The first
hazard warns 400 ticks into the fight (HAZARD_FIRST_TICKS, pinned in src/core/sim/systems/arcade/hazard.test.ts), so the specs now step
the first 240 ticks blind and poll every half warning (25 ticks, earth 50). Same assertions, no flag, no rotation.
Files: tests/e2e/support/stage-hazard-cases.ts (shared by stage-hazards-rest.spec.ts), tests/e2e/hazard-foe-overlap.spec.ts.

PC e2e before (job 20261223-071936-short-a00491): 38.6 + 40.8 + 66 + 72 + 55.1 = about 272 s summed test time (wall 4m45).
PC e2e after (job 20261223-074911-short-c3510d): 7.6 + 17.9 + 18.8 + 20.8 + 20.8 = 85.9 s (wall 1m37), -68 %.
Failing test without change: n/a (speed-only).
