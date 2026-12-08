---
status: done
added: 2026-12-02
---

# Test assertWipeable (nightly-sim directory wipe guard)

## Problem
`assertWipeable` in tools/ci/nightly-sim.ts decides whether `setup` may `rmSync` a directory recursively. It is safety-critical and no test calls it directly.

## Proposed fix
Add tests/repo/nightly-sim-assert-wipeable.test.ts covering each refuse branch (filesystem root, home dir, repo root, an ancestor of the repo, a non-empty directory without the marker) and the accept cases (absent, empty, marker-bearing, a child of the repo).

## Test
The new test itself, run with fresh directories under the worktree `.scratch/` only. Mutation: weaken one refuse check and the matching case must fail.
