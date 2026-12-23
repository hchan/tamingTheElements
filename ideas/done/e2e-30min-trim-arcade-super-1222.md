---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---
# e2e 30-min trim: tests/e2e/arcade-super.spec.ts (e2e-30min-trim-arcade-super-1222)

Cut the wall time of tests/e2e/arcade-super.spec.ts (151 s of test time in the last full PC run, 2026-12-21; measurement) by at least 15%
without losing any behavioural assertion: merge tests that boot the same scene, predicate waits instead of fixed frame waits, no redundant screenshots.
Do not touch arcade-pan, arcade-weather or tests/e2e/support/.

## Outcome

Merged the reduced-motion test and the listener-count test into the first arena boot (5 tests to 3): the OS reduced-motion preference is re-read live, so `emulateMedia` on the same page replaces a second boot, and the listener count is compared across both casts. A poll waits for the first cast's real-time camera shake to end before the reduced-motion cast (without it `shaking()` stayed true; two red runs showed that). All behavioural assertions kept; the `expects` floor still holds. Long gate (untagged).
Before (measurements, job raw-20261223-000745-short-871c92, 031e65d; the second run reused the same job, so it is not independent): 5 tests, 38.1 s summed test time, 45.9 s Playwright wall, PC load1 avg 9.0. After (measurement, job raw-20261223-001828-short-5f1896, f3c1ab7; the second run again reused that job): 3 tests, 31.2 s test time (-18%), 33.5 s wall (-27%), PC load1 avg 8.5. Both runs green. Note the first before run reported exit 99 (sha mismatch, dirty tree at that time) though the tests passed.
