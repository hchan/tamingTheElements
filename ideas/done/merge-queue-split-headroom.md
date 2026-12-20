---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---
# merge-queue.ts headroom split

tools/ci/merge-queue.ts sat at exactly 500 lines (the cap in tests/repo/file-size.test.ts) after mq-run-repo-tests-on-merge. Moved the stale-fork rebase (`rebaseInWorktree`, `ledgerResolution`) and the post-merge worktree removal (`removeBranchWorktree`, `worktreeBusy`) into tools/ci/merge-queue-worktree.ts, no behaviour change (`worktreeBusy` is still re-exported from merge-queue.ts). merge-queue.ts is now about 418 lines.

Ordering: queue this branch only after the mq-run-repo-tests-on-merge branch has merged (it is built on top of it).

Closed 2026-12-19: shipped in 82e2dab1f
