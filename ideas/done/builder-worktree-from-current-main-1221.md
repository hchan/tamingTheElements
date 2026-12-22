---
status: done
added: 2026-12-21
priority: medium
class: process
---

# Builder worktrees should start from local main with deps ready

Agent-tool worktrees fork from origin/main (200+ commits behind) and lack node_modules, so every builder must run `git merge main` and symlink node_modules by hand. Make worktree creation start from local main with deps ready (link or install). Related: builder-worktree-no-node-modules-1221 and ideas/done/worktree-deps-missing-silently.md.

## Outcome

No supported repo hook changes the base of an Agent-tool worktree (`.claude/settings.json` has only PreToolUse and Stop hooks; a `WorktreeCreate` hook would replace creation wholesale, so it was not used). Next best: `tools/ci/builder-worktree-prep.sh` fast-forwards the worktree to local main (ff-only, skipped when dirty or diverged) and symlinks node_modules from the main checkout. Briefs call `sh tools/ci/builder-worktree-prep.sh` first. Test: `tests/repo/builder-worktree-prep.test.ts`. Complements the offline install in builder-worktree-no-node-modules-1221 (separate branch).
