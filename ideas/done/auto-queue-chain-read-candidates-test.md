---
status: done
added: 2026-12-02
---

# Test readCandidates in tools/ci/auto-queue-chain.ts

## Problem
`readCandidates` (tools/ci/auto-queue-chain.ts) shells out to git to list local `wt-*` branches with their commits ahead of `main` and tip subject. tests/repo/auto-queue-chain.test.ts covers only the pure helpers (`planChain`, `namesIn`, `renderChain`) and `parseArgs`; the git-reading function has no test, so a change to the ref pattern, the `main..branch` range or the blank-line filter would go unnoticed.

## Proposed fix
Add tests/repo/auto-queue-chain-read-candidates.test.ts. It builds a throwaway repo under the worktree `.scratch/` and points the function at it through the `GIT_DIR` env override that `execFileSync` inherits. No source change.

## Test
Cases: rows for ahead and merged `wt-*` branches with the right counts and subjects; non-`wt-*` branches ignored; refs come back in name order with no duplicates; an empty repo (no `wt-*`) gives `[]`; a missing repo or missing `main` throws (visible, not a silent empty result). Mutation: change the `wt-*` pattern or the `main..` range and a case fails.
