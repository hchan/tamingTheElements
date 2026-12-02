---
status: idea
added: 2026-12-02
---
# e2e:durations --sync-src never adds new specs or drops removed ones

## Problem
`syncSrcTests` only maps over the keys already in the durations file. A new spec on disk is not added, so a sharded or targeted run can skip it silently (only a missing-durations warning). A spec deleted from disk stays with `srcTests: 0`. Pinned by `it.fails` tagged KNOWN-BUG:e2e-durations-sync-src-drops-and-adds in tests/repo/e2e-durations-sync-src-tests.test.ts.

## Proposed fix
Give `syncSrcTests` the spec list (`listSpecs()`); add absent specs with `sec: 0, tests: srcTests` flagged `upperBound`, drop keys no longer on disk, print both in the `--sync-src` diff.

## Test
Flip the two `it.fails` cases to `it`.
