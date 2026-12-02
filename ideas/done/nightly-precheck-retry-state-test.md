---
status: done
added: 2026-12-02
---

# Test the precheck retry state file

## Problem

`readRetryState` and `writeRetryState` in tools/ci/nightly-precheck-retry.ts had no test. `readRetryState` returns undefined for a missing, torn or mistyped file, and `submitRetryOn` (tools/ci/nightly-e2e.ts) then counts 0 retries, so a corrupt file silently resets the retry cap of 2 (only the 02:00 stop hour and the 6 h age limit still bound it). A silent reset can hide a red.

## Proposed fix

Add tests/repo/nightly-precheck-retry-state.test.ts that pins the round trip, the missing-file default and the corrupt-file behaviour, using a state dir under the worktree .scratch/. Separately (not in this WP) consider logging a line when a file exists but fails to parse.

## Test

`pnpm exec vitest run tests/repo/nightly-precheck-retry-state.test.ts`; breaking the parse or the type guard must fail a case.
