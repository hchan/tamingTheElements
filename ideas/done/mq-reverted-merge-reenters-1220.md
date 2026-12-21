---
status: done
added: 2026-12-20
size: S
priority: high
sim: no
class: process
---

# A merge the queue reverted can come back through another branch

Measured 2026-12-20 19:20: merge-queue reported `rc=21 ... merge reverted` for 738b13e3d (known-red status-ring entry), yet 738b13e3d is on main. worktree-agent-aaf19f55 had run `git merge main` while 738b13e3d was briefly on main (172786c41), so merging that branch (2e62372f0) re-introduced the reverted commit and turned main red on tests/repo/known-red.test.ts and known-red-ideas-exist.test.ts (fixed by known-red-link-fix-1220).

Fix: when merge-queue reverts a merge, record its sha; before merging any later branch, refuse (or strip) a branch whose history contains a recorded reverted sha that is not on main. mq-stale-ancestors.txt (mq-stale-ancestor-refusal-1220) is a hand-kept list; make the revert step append to it automatically.

Test: a tests/repo case with a temp repo: merge A, revert A, branch B that merged main-with-A; merge-queue refuses B. Fails on today's code.

## Outcome

The rc=21 revert step in tools/ci/merge-queue.ts now calls `recordRevertedMerge` (tools/ci/mq-reverted-shas.ts) before resetting main; it appends the branch tip to `<mqDir>/mq-reverted-shas.txt` (runtime file, not the tracked repo, so main stays clean). mq-add-guard.ts (exit 79) refuses another branch containing a listed sha not on main, and refuses re-queueing the same branch at the reverted tip until it has a new commit; `MQ_ADD_ALLOW_REVERTED=1` overrides. Tests: tests/repo/mq-reverted-merge-reenters.test.ts (3 of 5 cases fail without the wiring).
