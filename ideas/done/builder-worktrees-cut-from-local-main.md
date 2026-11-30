---
status: done
added: 2026-11-29
---

# Builder worktrees are cut from the last pushed commit, not local main

Seen 2026-11-29: `Agent` isolation worktrees start at origin/main (30564f3f9, the last push) while local main is about 2250 commits ahead, so a builder
cannot see the idea file or code its brief names (bench-chip builder exited with no change). Earlier builders worked around it with `git merge --ff-only main`.

- Find where the worktree is created for isolated agents (hook or config under .claude/, WorktreeCreate) and base it on local `main`.
- Fallback: a SessionStart/first-step helper `pnpm wt:sync` that fast-forwards the worktree to main, and a line in the builder brief template.
- Test in tests/repo that the helper fast-forwards a stale worktree. No sim files.
