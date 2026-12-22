---
status: done
priority: high
added: 2026-12-21
---

# Full e2e wall time vs test time gap

## Problem

Measured on PC job raw-20261221-140400-full-6e4f73 (sha 12ca251, 221 tests, 4 workers, retries 1), fetched with `gpu:fetch` and read from results.json, output.log and health.csv.

Correction to the brief: wall time was **38.3 min** (runSec 2302, Playwright 2295.6 s), not 81 min. Build and webServer start took 2.5 s, the first test began about 8 s in, queue was 0 s. Summed attempt durations are 7106 s, which is 29.6 min at 4 slots; the real gap is 2296 s minus 1777 s = about 519 s (8.7 min). The 30 min target is missed by about 8 min of wall.

| Rank | Cause | Minutes measured | Proposed fix | Size |
| --- | --- | --- | --- | --- |
| 1 | Serial tail: `online-result.spec.ts` (7 tests, 547 s, one file = one worker, `fullyParallel: false`) starts last, at t=1733 s, and runs alone until the end. Concurrency histogram: 4 slots busy 1296 s, 3 busy 380 s, 2 busy 172 s, 1 busy 437 s. Slot-seconds used 7106 of 9173 available (77 %). | 7.3 min with one slot busy | Split online-result into 3 files of about 180 s each, and/or start it first | S |
| 2 | Timeout attempts at the 60 s cap: 18 `timedOut` attempts = 1149 s; 34 attempts at or above 59 s = 2526 s (35 % of all test time). PC load1 averaged 40 (max 54; 60 of 76 samples above 24) on 12 cores with only 4 workers: Chromium SwiftShader oversubscribes the box. | 19.1 min slot time on timeouts (about 4.8 min wall) | Measure 3 vs 4 workers with load recorded; do not raise timeouts | M |
| 3 | Retries: 22 retry attempts = 1309 s of slot time, re-running 22 failed first attempts (1269 s). 8 end red, 14 flaky. | 21.8 min slot time (about 5.5 min wall; overlaps cause 2) | Retries 0 in timing runs; keep known reds out of the timing lane | S |
| 4 | Ramp-down and ordering: files run in name order, not cost order (ability-fx 729 s, online-result 547 s, arcade 440 s, arcade-pan 372 s, arcade-defence 325 s, arcade-weather 301 s). The 3-busy and 2-busy phases total 552 s. | 9.2 min with under 4 slots, before and around the tail | Longest-first explicit file order | S |
| 5 | Worker restarts: 38 worker indexes for 4 slots (each failure kills its worker). Same-worker idle gaps total 124 s over 205 gaps, max 13 s. | 2.1 min slot time (about 0.5 min wall) | Fewer failures (causes 2 and 3) | none |
| - | Setup: build 2.5 s, no global setup, no serial describe blocks in tests/e2e (grep: 0 files). Nothing over 2 min. | 0.1 min | none | none |

Largest single tests: online-result chat 211 s, arcade-pan KO 107 s (timed out, then 91 s retry), arena-smoke 104 s, tour-challenges-ladder 96 s.

## Proposed fix

One-line S briefs.

- `files:` tests/e2e/online-result.spec.ts, tests/e2e/online-result-chat.spec.ts, tests/e2e/online-result-resume.spec.ts | `goal:` split the 547 s file into 3 files of about 180 s so no single file holds the tail | `test:` tests/repo check that the split specs keep every original test title | `acceptance:` the next full run shows under 2 min with one slot busy.
- `files:` tools/ci/pc-job.ts, tools/ci/e2e-order.ts, tests/repo/e2e-order.test.ts | `goal:` pass the full lane an explicit spec list sorted by last-run cost, longest first | `test:` e2e-order.test.ts sorts a sample results.json and expects descending cost | `acceptance:` online-result and ability-fx start in the first 5 min of the next full run.
- `files:` tools/ci/pc-job.ts, tests/repo/pc-job-retries.test.ts | `goal:` run timing (measurement) jobs with TTE_E2E_RETRIES=0 so retry time is not counted | `test:` the pc-job render for a timing job sets retries 0 | `acceptance:` report.md shows 0 retry attempts for a timing job.
- `files:` tools/ci/pc-job.ts, docs/TESTING.md | `goal:` measure full-lane wall at 3 vs 4 workers with load1 recorded (timeouts at load 40 on 12 cores) | `test:` tests/repo check that the doc records the measured numbers | `acceptance:` a table of wall, timedOut count and max load for 3 vs 4 workers.
- `files:` tools/ci/e2e-reporter.ts, tests/repo/e2e-reporter-concurrency.test.ts | `goal:` print the concurrency histogram and tail-alone seconds in report.md so each run shows its wall gap | `test:` unit test on a fixture results.json | `acceptance:` report.md has a "Wall gap" section with slot utilisation.

## Test

Each brief carries its own test above. The fetched job stays in this worktree's `.scratch/run` and is not committed.

## Outcome

Analysis done (2026-12-21). Briefs taken from it: longest-first file order (queued), the online-result split (queued), and the 3 vs 4 workers measurement (running, idea e2e-full-3-vs-4-workers-measure-1221). Owner decision the same day: 45 min hard limit, 30 min soft target, so no further trim briefs unless a run passes 45 min.
