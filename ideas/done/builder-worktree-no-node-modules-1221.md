---
status: done
added: 2026-12-21
priority: low
class: process
---

# Some builder worktrees have no node_modules, so no pnpm script runs

Some builder worktrees (for example file-orphan-claim-1220) had no `node_modules`, so no pnpm script ran. Worktree creation or `check:builder` should link or install it. Related earlier fix: ideas/done/worktree-deps-missing-silently.md (made the failure loud); this is a recurrence on 2026-12-20. Check whether that fix covers agent-tool worktrees or only `base:check`, and make creation or `check:builder` run `corepack pnpm install --frozen-lockfile` (or link) when it is missing.

## Outcome

Added tools/ci/ensure-deps.sh (offline install when node_modules/.bin/tsx is missing, else a one-line error); base:check, pool:check and check:builder call it first. Test: tests/repo/ensure-deps-installs-missing.test.ts.
Note 2026-12-21: see also builder-worktree-from-current-main-1221 (same worktree-creation hook: fork from local main, not origin/main, and have deps ready).
