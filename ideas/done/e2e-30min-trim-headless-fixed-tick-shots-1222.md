---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Trim tests/e2e/headless-fixed-tick-shots.spec.ts wall time

Owner's top priority is a full e2e run of 30 min or less. tools/ci/e2e-durations.json (full run 2026-12-21) records 368 s for 13 tests in this spec. Cut its wall time by at least 15% with every test green: merge boots, in-page loops instead of per-tick round trips, fewer redundant screenshots.

## Outcome

Measurements on the PC (load1 avg 9.8 before, 10.2 after). Before (clean e1009d8 snapshot, job raw-20261223-001703-short-60c74a): 27.8 + 33.8 + 13.4 + 40.0 + 31.7 + 43.1 = 189.8 s summed test time, 3m19s Playwright wall. The second before-run (20261223-002127) returned identical per-test times and the same job id in its `e2e ran on` line, so it was a router replay of the same tree, not an independent sample. After (d4dfe89, job raw-20261223-002302-short-23282a): 28.0 + 17.1 + 14.0 + 32.9 + 36.1 = 128.1 s, 2m17s wall, 5 tests green: a 32.5% cut of summed time, 31% of wall.

Changes: the hit-stop hold test folded into the streak-fan test (one landHit boot; its assertions kept verbatim, the duplicate hit-stop-landing and plus2 PNGs dropped since streak-fan-landing is the same tick); the aged-2 frames of the streak-fan and light-hit tests are now a frame wait, not a PNG (their counts are still asserted); the earth floor skips the banner shots (the banner is hero-independent; the earth super shot stays). No `expects` floor changed. typecheck, eslint and tests/repo/e2e-inline-raf-guard.test.ts pass.

Second after-run (e81ced9, job raw-20261223-002920-short-99d77d, load1 avg 10.3): 29.5 + 16.6 + 14.2 + 32.3 + 37.3 = 129.9 s, 2m18s wall, 5 green. Mean of the two after-runs 129.0 s against the single independent before-run 189.8 s: a 32% cut (measurement).
