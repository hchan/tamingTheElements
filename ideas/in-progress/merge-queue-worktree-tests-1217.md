---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Tests for tools/ci/merge-queue-worktree.ts

`pool:check --next` reported `untested tools/ci/merge-queue-worktree.ts`. Added `tests/repo/merge-queue-worktree.test.ts`:
a throwaway git repo under `.scratch/` (chdir, since the helpers run git in cwd) covering `rebaseInWorktree` (no worktree,
clean rebase, non-ledger conflict aborts, ledger conflict auto-resolves), `ledgerResolution`, `worktreeBusy` and
`removeBranchWorktree` (keep rules, removal, untracked archive). Failing-first: inverting `worktreeBusy` turns 5 tests red.
