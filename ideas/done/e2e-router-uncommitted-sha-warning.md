---
status: done
sim: no
size: S
added: 2026-12-08
---

# e2e router: warn before running on an uncommitted worktree

A builder ran pnpm e2e before committing; the router tested a snapshot sha and exited 99 (MISMATCH: NOT proof for HEAD). Print the warning before the run, or refuse with a hint to commit first, so builders commit then run.
