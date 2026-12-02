---
status: done
added: 2026-12-02
---

# coord:tick agent-branch lines: make a git failure visible

## Problem

`collectAgentBranches` (tools/ci/coord-tick-branches.ts) runs `git worktree list --porcelain` through a helper that returns an empty string on a non-zero exit, so a failing git looks the same as "no agent worktrees" and the agent-branch lines silently vanish from `coord:tick`. A silent check counts as red.

## Proposed fix

`collectAgentBranches` returns `{ error }` (first stderr line, or the spawn error) when `git worktree list` fails, and an empty list only when git succeeds with no agent worktrees. `agentBranchLines` turns the marker into one line `RED agent branches: git worktree list failed: <first stderr line>`. coord-tick.ts only widens the `agentBranches` dep type.

## Test

tests/repo/coord-tick-branches-collect.test.ts: collect from a non-git directory returns the marker; the lines helper prints the RED line; a repo with no agent worktrees still returns `[]`. Fails on main (collect returns `[]`).
