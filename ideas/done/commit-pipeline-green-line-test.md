---
status: done
added: 2026-12-01
---

# Test greenLine branches in commit-pipeline

## Problem

`greenLine` in `tools/ci/commit-pipeline.ts` (the "newest PC green" footer of `pnpm pipeline:table`) has three branches no test asserts: a null input, `behind === null` printing `?`, and `staleForNightly` choosing `STALE >6h` versus `fresh`. A flipped ternary would mislead the nightly diagnosis silently.

## Proposed fix

Add `tests/repo/commit-pipeline-green-line.test.ts` with exact-string asserts for each branch. `greenLine` is already exported, so no source change.

## Test

The new test; mutate the `staleForNightly` ternary and confirm it fails, then revert.
