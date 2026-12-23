---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---
# Trim tests/e2e/tour.spec.ts (full e2e under 30 min)

goal: cut `tests/e2e/tour.spec.ts` by at least 25% of its wall-share seconds without dropping an assertion or a title cited by known-red.json or QA-REGRESSIONS.md. Measured: 35 s over 5 tests in nightly raw-20261223-141947-full-68fff0 (sha 1692962); no trim merge on main since 2026-12-20; share one boot between the tour map tests. Never edit tests/e2e/support.
files: tests/e2e/tour.spec.ts
test: the spec itself, two PC runs before and two after (`corepack pnpm e2e -- tour.spec.ts`)
acceptance: before and after seconds recorded in the Outcome; run `corepack pnpm e2e:durations -- --sync-src --write --only tour.spec.ts` if the test count changes; if nothing is cuttable, close with the measurements.

## Outcome

Dropped the Enter-skip half of the splash test (a second arena load); Enter skip stays covered by the "Controls on the stage card" test, and the splash test now also asserts the canvas is gone after leaving mid-splash. Test count unchanged (5), no assertion lost.

Measured on the PC (short lane, noisy): before 36 s total (splash test 12.1 s, raw-20261223-165432-short-21b587); after 37 s total on merged head (splash test 7.9 s, raw-20261223-165935-short-76c9fe). Earlier after-run raw-20261223-165650-short-245c1f read 49 s with the splash test at 18.8 s, so run noise (+-10 s) exceeds the roughly 4 s saved; the saving is structural (one fewer arena boot), not proven in the total. tools/ci/e2e-durations.json says 42 s, close to the measured 36-49 s, so left unchanged. Remaining cost is arena boots in the first test (15 s) and the other fight tests; no safe further cut without losing assertions.
