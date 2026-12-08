---
status: done
added: 2026-12-02
---

# nightly-status dedupeByTitle drops later, different errors

## Problem

`dedupeByTitle` in `tools/ci/nightly-status.ts` collapses repeats of one file+title and keeps only the first entry's line and error. When a later repeat failed with a different error (for example a retry or another project failing differently), the owner never sees it, against the rule that a red status shows file:line and the error.

## Proposed fix

Keep the first error, and collect each distinct later error in `otherErrors`; `refWhere` and `briefLine` append ` (+N other errors: <first 120 chars of each>)`.

## Test

`tests/repo/nightly-status-dedupe-errors.test.ts`: differing errors are kept once each, equal errors add nothing, a second dedupe pass keeps them, output is clipped to 120 chars. Fails on main (no `otherErrors`).
