---
status: done
added: 2026-12-02
---
# e2e:durations --sync-src never adds new specs or drops removed ones

## Problem
`syncSrcTests` only maps over the keys already in the durations file, so a new spec is not added and a deleted one stays with `srcTests: 0`. Impact checked 2026-12-02: this is NOT a silent skip. The nightly set is built from the on-disk listing (tools/ci/e2e-nightly-set.ts:98, restFiles :87) and costs a missing spec at DEFAULT_SPEC_SEC (:44, warning at :54); touched-specs costs unknown specs via costOf (tools/ci/touched-specs.ts:118) with a warning; tests/repo/touched-specs.test.ts:255 fails on a stale (gone) entry or more than 10 missing ones. The two `it.fails` became a plain characterisation test in tests/repo/e2e-durations-sync-src-tests.test.ts. Resolved as no change needed.

## Proposed fix
Give `syncSrcTests` the spec list (`listSpecs()`); add absent specs with `sec: 0, tests: srcTests` flagged `upperBound`, drop keys no longer on disk, print both in the `--sync-src` diff.

## Test
Flip the two `it.fails` cases to `it`.
