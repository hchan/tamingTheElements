---
status: done
size: S
added: 2026-11-30
sim: no
---

# Prune: skip young worktrees, clean orphan dirs

`worktree:prune --apply` left orphan directories (a `.git` file, worktree unregistered) for just-finished builder worktrees: cleanup-b2-guard-prune-tier1, harvest-worktree-ideas, nightly-status-verdict-line, prune-salvage-expire.

## Brief

- Skip worktrees whose branch tip or directory is under 60 min old at removal time; re-check right before removal, not only at scan time.
- Make `--apply` clean orphan directories whose branch is merged: run `git worktree repair` or remove the dir after verifying it is clean.
- Test: a fixture worktree younger than 60 min is kept; an orphan dir of a merged branch is removed.

## Done

Default min age 120 min (creation from first HEAD reflog entry, re-checked right before removal); unregistered dirs holding only .git/node_modules/dist are removed, others kept with a reason. Tests in tests/repo/worktree-prune.test.ts.
