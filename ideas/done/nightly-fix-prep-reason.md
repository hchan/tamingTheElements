---
status: done
added: 2026-12-01
---

# Pin nightlyReason's blocker text with a test

## Problem

`nightlyReason` in tools/ci/nightly-fix-prep.ts writes the one-line blocker text for the push status and the NO VERDICT notify line. No test names it, so a change such as swapping `||` for `??` (an empty reason would then print nothing instead of the unrecorded count) would pass unnoticed and the push blocker would stop naming the real cause.

## Proposed fix

Add tests/repo/nightly-fix-prep-reason.test.ts covering: no status, a reason used verbatim, an empty reason falling back to the unrecorded count, `extra` appended in parentheses, and an empty `extra` appending nothing. No behaviour change.

## Test

`corepack pnpm exec vitest run tests/repo/nightly-fix-prep-reason.test.ts`; mutation: `||` to `??` fails the empty-reason case.
