---
status: done
added: 2026-12-02
---

# Direct tests for loadKnownRed and gitIsAfter

## Problem

`loadKnownRed(root)` and `gitIsAfter(root)` in `tools/ci/known-red.ts` decide which reds are excused for the push, but no test calls them directly. Only the pure `parseKnownRed` and `closeKnownRed` are covered.

## Proposed fix

Add `tests/repo/known-red-load.test.ts` with a fake root under `.scratch/` and a throwaway repo. Pin valid entries, a missing file, torn JSON, malformed rows, and the pass-after, pass-before and unknown-sha cases of `gitIsAfter`. Torn JSON silently becoming empty is pinned as `it.fails` (KNOWN-BUG:known-red-torn-json-silent).

## Test

`corepack pnpm exec vitest run tests/repo/known-red-load.test.ts`; mutation: make `loadKnownRed` return `[]` for torn JSON and see a case fail.
