---
status: done
added: 2026-12-01
---

# merge:queue ratchet map should use dataFileTests

`tools/ci/data-file-tests.ts` (affected-tests-data-files) maps a changed tools/ci/*.json or tests/fixtures/** file to the repo tests that name it, directly or through one tools/ci module. gate:fast already runs the full repo project for any non-src change, and check:builder sends tools/ci paths to gate:fast, so the remaining gap is merge:queue's cheap check: `RATCHET_TESTS_BY_PATH` in `tools/ci/merge-queue-pure.ts` maps e2e-durations only to touched-specs.test.ts, which is how 7c7e5b0 reached main red (e2e-p0.test.ts, 1 h to detect). Make `ratchetTestsFor` union in `dataFileTests(changed)`. Not done in the WP because merge-queue* was off limits.
