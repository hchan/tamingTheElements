---
status: done
added: 2026-12-01
sim: no
size: S
---

# Nightly precheck red: worktree-prune fixtures (duplicate, already fixed)

Precheck record at ef42853 (finished 2026-12-01T06:05Z, committed 2026-11-30 22:59 -0700) failed 13+ worktree-prune fixtures ("expected true to be false") only inside `.scratch/nightly-wt`; the same file passes on main (28/28, re-run in a fresh worktree).

Cause: the absolute worktree path matched `PROTECTED_RE` (`nightly-wt`), so every fixture under `<cwd>/.scratch/wtprune-*` was protected when cwd was nightly-wt. Not env vars, identity or contention. Fixed by de4e78d5d (repo-relative `protectPath`, merged 2026-11-30 23:46 -0700, 47 min after ef42853 was tested), see ideas/done/nightly-precheck-worktree-prune-nested-wt.md. No further code change needed; the next precheck on a main containing de4e78d5d should pass this file. The 2026-12-01 01:00 log run (396f450) shows the same file red (31 failed in 10 files) because it also predates the fix.
