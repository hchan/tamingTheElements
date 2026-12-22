---
status: idea
added: 2026-12-21
priority: medium
class: process
---

# Builder worktrees should start from local main with deps ready

Agent-tool worktrees fork from origin/main (200+ commits behind) and lack node_modules, so every builder must run `git merge main` and symlink node_modules by hand. Make worktree creation start from local main with deps ready (link or install). Related: builder-worktree-no-node-modules-1221 and ideas/done/worktree-deps-missing-silently.md.
