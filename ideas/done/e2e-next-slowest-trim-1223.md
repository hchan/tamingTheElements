---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Trim tests/e2e/arcade-pan.spec.ts (next slowest after online-result)

Owner goal: full e2e at most 30 min. Nightly raw-20261223-073044-full-2322b6: arcade-pan.spec.ts summed 167.3 s over 5 tests,
the slowest spec not already being trimmed (pick table in the builder scratch). Plan: share one Arcade page across the camera
tests and merge the duplicate settles. Keep the KO punch-in test by title (tools/ci/known-red.json entry).
Acceptance: summed spec time drops 40% or more.

## Outcome

tests/e2e/arcade-pan.spec.ts: one shared Arcade page (beforeAll) and the three duplicate-settle tests merged into two (five tests became four; the KO punch-in test keeps its title for known-red.json; every assertion kept). Same router command, solo on the PC:
before 98 s wall, test sum 83.0 s (PC e2e raw-20261223-083322-short-3bbb7b, 5 passed); after 43 s wall, test sum 36.8 s (PC e2e raw-20261223-083721-short-405803, 4 passed). -56% sum, -56% wall.
Nightly raw-20261223-073044-full-2322b6 had it at 167.3 s under load. No new test file: the spec itself is the test (tests/e2e/arcade-pan.spec.ts); no QA-REGRESSIONS row cites it.
