---
status: done
added: 2026-11-28
---

# merge:queue auto-rebases a stale fork once

Exit 8 (stale fork, more than 20 first-parent commits behind main) always needed `git rebase main` and a requeue by hand.

What shipped: `ensureForkFresh` (tools/ci/merge-queue-pure.ts) is used by `mergeLocked` in tools/ci/merge-queue.ts. On a stale branch it runs `git rebase <main HEAD>` once in the branch's own worktree, rechecks, and continues. It still exits 8 when the branch has no worktree, the rebase conflicts (aborted cleanly), or it is still stale after the rebase. `--allow-stale` skips the check as before. Test: tests/repo/merge-queue-auto-rebase.test.ts (fails without the helper).
