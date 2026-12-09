---
status: done
added: 2026-12-08
sim: no
size: S
priority: medium
---

# idea-claim: shared lock dir, status on claim, unknown slug leaves no lock

The CLI joined an absolute git-common-dir onto the toplevel (per-worktree lock), left `status: idea` after the move, and kept the lock folder for an unknown slug.
