---
status: idea
added: 2026-11-29
sim: no
size: S
---

# Sweep brainstorm ideas that already merged

Several `ideas/brainstorm/` files are already done on main (for example `nightly-fix-worktree-low-disk`: its slug has a `Merge ... (slug)` commit and a Progress line saying the work shipped) yet still count as launchable candidates. Find them (`git log main --grep='(<slug>)'` plus a Progress line), `git mv` each to `ideas/done/` with `status: done`, and keep `tests/repo/ideas-queue.test.ts` green. Only move files whose whole acceptance is met; leave partial ones and note what is open.

Files: ideas/brainstorm (moves only)
Sim: no
Tests: tests/repo/ideas-queue.test.ts
Acceptance: the brainstorm count falls; no idea with open work is moved.
