---
status: brainstorm
added: 2026-11-29
---

# base:check reported missing by builders in fresh agent worktrees

sim: no | size: small | blocked-by: none

Five builders this session reported `corepack pnpm base:check` as non-existent and used the manual fallback, yet it exists on main (`package.json` line 71, `tools/ci/base-check.ts`). Agent worktrees start from an older commit that predates the script, so step 0 of `.claude/agents/wp-implementer.md` fails before the reset. Fix: change step 0 to run `git checkout -B "$(git branch --show-current)" main` first, then `base:check`; add a repo test pinning the wording.
