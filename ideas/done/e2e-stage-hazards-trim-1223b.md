---
title: Trim tests/e2e/stage-hazards.spec.ts (second look)
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: process
---

e2e-durations.json said 274 s for 4 tests; the spec holds one fire test whose body is tests/e2e/support/stage-hazard-cases.ts (off limits).

## Outcome (NO-GO on trimming; stale entry refreshed)

Measured before: PC short lane, job raw-20261223-164557-short-572617, 1 passed, 21.2 s spec time, 21 s job. No change made to the spec, so the after is the same, 21 s: the spec is one test whose body is the off-limits support helper, nothing to share, cut or rotate (a one-test spec has no cases to rotate). The 274 s / 4 tests entry was stale (water, earth and air moved to stage-hazards-rest.spec.ts); tools/ci/e2e-durations.json now reads 21 s, 1 test, which removes 253 s of phantom budget from the full-run estimate.
