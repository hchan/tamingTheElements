---
status: done
added: 2026-11-29
sim: no
size: S
---

# Rebase stale builder bases

Builders' branches cut from an old base (30564f3f9) show reds already fixed on main (e.g. Training dom tests). Have `mq-add` or the agent briefs rebase/reset the branch onto main first (WP step 0 does this by hand today).

## Findings: already shipped

Covered by WP step 0 in .claude/agents/wp-implementer.md (`corepack pnpm base:check --fix`, commit 3a2c42f1a), which resets a clean worktree to main; pinned by tests/repo/wp-implementer-base-check.test.ts. Verified 2026-11-29.
