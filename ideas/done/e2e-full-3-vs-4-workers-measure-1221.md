---
status: done
added: 2026-12-21
priority: high
class: process
---

# Measure full e2e with 3 workers against 4

The last full e2e (4 workers, PC) took 38.3 min wall with 18 timedOut attempts, 22 retries (1309 s) and PC load1 about 40 on 12 cores. Run one full e2e with the existing `--workers 3` router flag and compare wall time, timeouts and retries. Record both numbers in the idea Outcome and set the default to the faster setting.

## Outcome

Measured 2026-12-22 on the idle PC (4060 box), important tier (65 spec files, 199 tests, the nightly set), full lane, 1 retry.

| workers | job | Playwright wall | passed | failed | flaky | timedOut | retries |
|---|---|---|---|---|---|---|---|
| 4 (nightly, e11fccc) | raw-20261222-060010-full-b52bfc | 17m56s | 194 | 0 | 5 | n/a | 5 (one per flaky) |
| 3 (f529ba5) | raw-20261222-092047-full-04f669 | 15m36s | 199 | 0 | 0 | 0 | 0 |
| 4 (older, loaded PC) | n/a | 38.3 min | n/a | n/a | n/a | 18 | 22 |

3 workers was 13% faster than the 4-worker nightly (15.6 vs 17.9 min) with no flaky tests; PC load1 averaged 26.6 (max 30.8) during the run. Single sample each, so the flaky delta is suggestive, not proven. Decision: nightly full-lane default set to 3 (`FULL_LANE_WORKERS` in tools/ci/pc-job.ts), pinned by tests/repo/e2e-workers-pc-lane.test.ts and tests/repo/pc-job.test.ts.

Caveats: a first attempt (`pnpm e2e -- --workers 3`, job raw-20261222-081843-full-5992ef) ran the whole 752-test suite, not the important tier, and was cancelled after about 1 h (not comparable). A second attempt without `--pc-detach` died with "No tests found" (raw-20261222-091833-full-886fc8); the run above used `--full --workers 3 --pc-detach <important specs>` then `--pc-attach`. The summary line prints `x4` on attach (label only; Playwright reported "using 3 workers").
