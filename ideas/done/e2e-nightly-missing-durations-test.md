---
status: done
added: 2026-12-01
---
# Pin missingDurations and missingDurationsWarning

## Problem
`missingDurations` and `missingDurationsWarning` in tools/ci/e2e-nightly-set.ts only have a loose check (regex match, no path input, no exact text) in e2e-nightly-set.test.ts. Dropping the `base()` call, which maps `tests/e2e/x.spec.ts` to `x.spec.ts`, would go unnoticed and report every spec as missing.

## Proposed fix
Add a focused test file; no source change.

## Test
tests/repo/e2e-nightly-missing-durations.test.ts: known spec, unknown spec, directory path, empty list, exact warning text. Mutation: remove base() and see it fail.
