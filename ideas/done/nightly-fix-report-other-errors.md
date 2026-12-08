---
status: done
added: 2026-12-02
---

# Nightly fix report hides otherErrors that dedupe keeps

## Problem

`morningReport` in `tools/ci/nightly-fix-logic-report.ts` builds its own "Do next" line for unclassified reds from `error` only. `dedupeByTitle` (nightly-status.ts) now keeps later, different errors in `otherErrors`, but the morning report never shows them, so the owner still sees one error where a spec failed in several ways.

## Proposed fix

Import the exported `otherErrorsNote` from `./nightly-status` and append it after the first error in the Do next line. No duplicated formatting.

## Test

In `tests/repo/nightly-fix-logic-report.test.ts`: a red with `error` plus `otherErrors` prints `(+1 other error: ...)` in the Do next line; fails without the change.
