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
