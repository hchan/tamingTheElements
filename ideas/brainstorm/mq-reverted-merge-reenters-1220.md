---
status: idea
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
