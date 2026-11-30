---
status: idea
added: 2026-11-30
sim: no
size: S
---

# gate:fast and gate:commit refuse or warn on a stale base

Problem: a builder whose worktree base was far behind main ran `gate:fast`/`gate:commit` on the PC and got reds that main had already fixed (ideas-queue status lines), which wasted a builder report. Related: [rebase-stale-builder-bases](../done/rebase-stale-builder-bases.md), [merge-queue-stale-fork-threshold](../done/merge-queue-stale-fork-threshold.md) (merge time only).

Change: at the start of `gate:fast` and `gate:commit` (also when run on the PC), count first-parent commits between `git merge-base HEAD main` and main; above 20 (reuse `MAX_FORK_BEHIND` from tools/ci/merge-queue-pure.ts) refuse with exit non-zero and the rebase command, or warn under an env opt-out. Acceptance: a pure-function test for the count and message.
