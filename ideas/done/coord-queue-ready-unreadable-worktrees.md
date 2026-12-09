---
status: done
added: 2026-12-01
source: scout-c4-refill2
---

# coord-queue-ready-unreadable-worktrees

files: tools/ci/coord-queue-ready.ts, tests/repo/coord-queue-ready.test.ts
goal: `queueReady` drops a worktree branch when any git call throws ("skip unreadable worktree"), so a finished builder branch never shows as ready to merge. Collect those branches and append `unreadable: <branch>, ...` to `queueReadyText`.
test: an io fake whose git throws for one worktree-agent-* branch makes the text contain "unreadable: worktree-agent-x". Fails today.
acceptance: unreadable worktrees are listed. Readable rows are unchanged.
sim: no
size: S
