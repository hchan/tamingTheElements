---
status: done
size: S
added: 2026-11-30
sim: no
---

# Builders rerun a red spec on main in the same job

A builder that sees a red spec on its branch should also rerun it on main in the same PC job, so "pre-existing" is answered at once instead of costing another PC round.

## Brief

Add the rule to `.claude/agents/wp-implementer.md` (run the red spec on main in the same router job and copy both `e2e ran on:` lines into the report) and a pin in `tests/repo/builder-worktree-rule.test.ts`.

Done: merged on main as d68db2257 Merge Merge builder reruns red spec on main in same job (builder-rerun-red-on-main-same-job).
