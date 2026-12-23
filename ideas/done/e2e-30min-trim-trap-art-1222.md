---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Trim tests/e2e/trap-art.spec.ts wall time

Owner's top priority is a full e2e run of 30 min or less. Cut the wall time of tests/e2e/trap-art.spec.ts (7 tests; last recorded 175 s for 8 attempts, stale multi-worker figure) by at least 15% without losing behavioural coverage: merged boots, predicate waits instead of fixed waits, fewer redundant steps.

## Outcome (stopped, no spec change)

The recorded 175 s in tools/ci/e2e-durations.json is stale. Measurement, one baseline PC run (job raw-20261223-002450-short-13498e, sha e74575f, 1 worker, PC load1 avg 10.4, max 10.56): 7 passed, per-test 7.8 + 8.5 + 7.7 + 8.1 + 5.9 + 10.7 + 7.8 = 56.5 s summed, Playwright 1.1 m, job 68 s (rc 0).
Under the 60 s stop rule. Each test boots its own scene (different race, ruleset or tour setup) and the rest is fixed sim stepping (stepLive 1, 14, 30, 60 ticks) plus two frame waits; merging boots is not possible without a restart per race, so a 15% cut (about 8 s) is not available without losing coverage. No spec edit, no second run; left in brainstorm with the numbers.
