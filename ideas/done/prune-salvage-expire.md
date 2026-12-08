---
status: done
added: 2026-11-30
---

# worktree:prune --expire-salvage: delete old refs/salvage entries

Size S, sim: no. `worktree:prune` saves removed worktrees' uncommitted files to `refs/salvage/<name>`; those refs keep blobs alive forever.
Add `--expire-salvage [days]` (default 14): list refs/salvage with commit date and subject, delete those older than N days only with `--apply` (dry run default). Never touches other refs. Pure selection function in tools/dev/worktree-salvage-expire.ts, real-git fixture test in tests/repo/worktree-prune.test.ts.
