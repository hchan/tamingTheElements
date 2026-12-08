---
status: done
added: 2026-12-02
---

# Unit tests for dedupeByTitle and ageText (nightly-status)

## Problem

`dedupeByTitle` and `ageText` in `tools/ci/nightly-status.ts` had no direct unit tests. They feed the red list the owner reads: a dedupe that dropped an entry would be a silent red, and a wrong age would mislabel a stale red as live.

## Proposed fix

Add `tests/repo/nightly-status-dedupe-age.test.ts`: distinct titles in different files stay separate, repeats collapse into `times` (summing earlier `times`) with the total still equal to the raw count, order is kept, input is not mutated. `ageText`: whole-hour rounding, startedAt fallback, missing or invalid timestamps read `age unknown`, a future timestamp clamps to `0 h old`.

Findings while reading (no silent-red bug found, nothing fixed):
- `TestRef` has no state field, so "keep the worst state" does not apply to `dedupeByTitle`; the red/flaky/failed split happens before it.
- Repeats with the same file+title keep only the first entry's `line` and `error`; later differing errors are dropped (count kept in `times`). Minor.
- A future `finishedAt` (clock skew) clamps to `0 h old` and so looks fresh; `staleRedNote` duplicates the same age expression instead of calling `ageText`.

## Test

`corepack pnpm exec vitest run tests/repo/nightly-status-dedupe-age.test.ts`. Mutation check: keying by title only fails two tests.
