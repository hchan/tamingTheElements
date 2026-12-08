---
status: done
added: 2026-12-02
sim: no
size: S
---

# Catch stale e2e-durations srcTests before the merge lands

## Problem

A builder added a test to `tests/e2e/online-result.spec.ts` (commit 3163a418e) without re-stamping `srcTests` in `tools/ci/e2e-durations.json`. The merge went through: `merge:queue` runs only the cheap check (typecheck, depcruise, eslint of changed files, `tools/ci/merge-queue.ts:5`) and `gate:fast` exits 3 in builder worktrees. Only `tests/repo/touched-specs.test.ts:267` ("records each spec test( count as it is in the tree") caught it, after main was red.

Neither `tools/ci/builder-result.ts` (writes five lines, no content checks, `main()` at line ~125) nor `base:check` looks at srcTests.

## Proposed fix

In `tools/ci/builder-result.ts` add a separate pure function `srcTestsStaleLines(changed, durations, testsIn)`: when the branch diff against main touches `tests/e2e/**/*.spec.ts`, reuse `staleSrcTests` (`tools/ci/e2e-durations.ts:97`) and return one line per stale spec plus the fix command `corepack pnpm e2e:durations -- --sync-src --write`. `main()` prints those lines and exits 1 before writing the result, so the builder fixes it before reporting. No change to frozen gate.ts or merge-queue.

## Test

`tests/repo/builder-result-srctests.test.ts` with a fixture repo under `.scratch/`: stale count flagged, up-to-date passes, no spec change in diff is not checked. Fails without the function.
