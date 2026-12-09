---
status: done
added: 2026-12-02
---
# Test syncSrcTests in e2e-durations

## Problem
`syncSrcTests` (tools/ci/e2e-durations.ts) re-stamps `srcTests` for every spec in `tools/ci/e2e-durations.json` and had no direct test. A spec missing from the durations file can be skipped by a sharded or targeted run (a silent check), so the add/drop/keep behaviour must be pinned.

## Proposed fix
Add tests/repo/e2e-durations-sync-src-tests.test.ts with fixtures under the worktree `.scratch/` (via `buildTestsIn(root)`). Pin: existing `sec`/`tests`/`upperBound` are kept, `srcTests` is re-stamped, input is not mutated, malformed input throws instead of resetting to empty. Findings are pinned as `it.fails` (KNOWN-BUG:e2e-durations-sync-src-drops-and-adds): a spec on disk but absent from durations is not added, and a deleted spec stays with `srcTests: 0` instead of being dropped.

## Test
`corepack pnpm exec vitest run tests/repo/e2e-durations-sync-src-tests.test.ts`; dropping `...v` in the spread must fail the keep case.
