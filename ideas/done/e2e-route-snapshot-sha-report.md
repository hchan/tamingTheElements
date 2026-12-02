---
status: done
added: 2026-12-01
---
# e2e ran on: print the worktree HEAD next to a snapshot sha

sim: no, size: S

## Finding

A builder read `e2e ran on: PC (... sha 19aa2e0 ...) -> exit 0` with worktree HEAD 49e9084 and assumed the router tests a snapshot. Verified:

- `tools/ci/pc-snapshot.ts:120` builds the job source with `git commit-tree <tree> -p HEAD` over tracked changes plus untracked non-ignored files, so the sha the job records is a snapshot commit, not HEAD.
- The gate is sound, not a hole: `warnHead` and `report` in `tools/ci/e2e-route.ts` / `e2e-route-remote.ts` compare the TREE of the ran sha with `HEAD^{tree}`; a different tree gives the WARN and `shaGate` turns a green into exit 99 (RUN_SHA_MISMATCH). A different sha with the same tree passes.
- Gap was only readability: the line showed the snapshot sha with no way to tie it to HEAD.

## Done

The line now reads `sha 19aa2e0 = snapshot of HEAD 49e9084, <time>` when the sha differs from HEAD and the trees match (`ranOnTail` 4th argument, `snapshotHead` in e2e-route.ts). Uncommitted edits are part of the snapshot tree, so the note says the run covers the worktree state, not only the commit.
