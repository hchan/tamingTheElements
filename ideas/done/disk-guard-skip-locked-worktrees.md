---
status: done
added: 2026-11-29
sim: no
size: S
---

# Disk guard: handle locked agent worktrees

The disk guard's `git worktree remove` fails on locked agent worktrees (stale locks with dead pid, e.g. 20981). When the lock's pid is no longer alive, unlock (`git worktree unlock`) before removing; otherwise skip the worktree and log it.
