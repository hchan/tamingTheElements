---
status: done
added: 2026-12-02
sim: no | size: S | blocked-by: merge of branch worktree-agent-a5f548ded74c71612 (same file)
---

# coord-tick-branches stays silent when git worktree list fails

## Problem

In `tools/ci/coord-tick-branches.ts`, if `git worktree list` itself fails the collector returns no rows. The tick then looks like "no branches need attention", which hides a broken state.

## Proposed fix

When the command exits non-zero, return one row printed as `needs look: git worktree list failed` (with the exit code), instead of an empty list.

## Test

A unit test next to the collector's existing tests that injects a failing `git worktree list` runner and expects exactly that one line; it fails on current main because the result is empty.

Found implemented on main (sweep 2026-12-08)
