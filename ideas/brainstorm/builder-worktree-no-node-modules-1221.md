---
status: idea
added: 2026-12-21
priority: low
class: process
---

# Some builder worktrees have no node_modules, so no pnpm script runs

Some builder worktrees (for example file-orphan-claim-1220) had no `node_modules`, so no pnpm script ran. Worktree creation or `check:builder` should link or install it. Related earlier fix: ideas/done/worktree-deps-missing-silently.md (made the failure loud); this is a recurrence on 2026-12-20. Check whether that fix covers agent-tool worktrees or only `base:check`, and make creation or `check:builder` run `corepack pnpm install --frozen-lockfile` (or link) when it is missing.
