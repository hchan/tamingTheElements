---
status: done
added: 2026-12-02
---

# Log a corrupt precheck retry state file

## Problem

`readRetryState` (tools/ci/nightly-precheck-retry.ts) returns undefined for a torn, empty or mistyped file, the same as for a missing file. The caller `submitRetryOn` (tools/ci/nightly-e2e.ts) then resets the retry cap to 0 and logs nothing. A silent check counts as red (owner rule), and the reset hides a retry loop.

## Proposed fix

Inside nightly-precheck-retry.ts only: when the file exists but fails to read, parse or validate, write one stderr line `nightly-precheck-retry: corrupt retry state at <path>: <reason>`. The return value stays undefined so frozen callers are unchanged. A missing file (ENOENT) stays silent.

## Test

Extend tests/repo/nightly-precheck-retry-state.test.ts: spy on process.stderr.write; torn, empty, mistyped and null files log exactly one line; missing and valid files log none. Revert the source with `git checkout HEAD -- tools/ci/nightly-precheck-retry.ts` and the log cases must fail.
