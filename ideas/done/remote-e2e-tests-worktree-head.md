---
status: done
added: 2026-12-02
---

# Remote short e2e must test the worktree HEAD

## Problem

A green PC e2e run could have tested a different sha than the worktree HEAD without the router noticing (inferred from the fix).

## Proposed fix

tools/ci/e2e-route.ts exits 99 when a green PC e2e tested another sha than the worktree HEAD.

## Test

Added tests/repo/e2e-route-worktree-head.test.ts (with a small addition to tests/repo/e2e-route-testkit.ts).
