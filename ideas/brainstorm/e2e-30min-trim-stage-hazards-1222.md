---
title: Trim tests/e2e/stage-hazards.spec.ts wall time
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

tools/ci/e2e-durations.json records 274 s for 4 tests, but the spec now holds one test (fire stage; water, earth and air moved to stage-hazards-rest.spec.ts). The body lives in tests/e2e/support/stage-hazard-cases.ts, which is off limits for this slice.

## Outcome (no trim, left in brainstorm)

The 274 s / 4 tests in e2e-durations.json is stale: water, earth and air moved to stage-hazards-rest.spec.ts, so this spec is one test (fire). Its body is the shared helper tests/e2e/support/stage-hazard-cases.ts (off limits for this slice), and the spec's own comment says the fixed-tick hazard shot takes about 50 s.

One measurement (PC, short lane, job raw-20261223-001829-short-437d80, sha 3fa0493): 1 passed, 55.1 s spec time, 55 s job, queue 0 s, PC load1 avg 9.6 (max 9.55). Under the 120 s threshold and the time is the fixed-tick hazard sequence in the support helper, so no cuttable work in the spec file. No before/after pair was run. The only remaining lever is the support helper (belongs to whoever owns tests/e2e/support/), or refreshing the stale 274 s entry in tools/ci/e2e-durations.json (should read about 55 s, 1 test).
