---
status: done
added: 2026-11-29
sim: no
---

# Builders: no short timeout on e2e runs, commit before gates

Observed 2026-11-29: builders wrapped e2e runs in `timeout 590` and the run died, so the router's own limits never applied. Several builders also ended with 0 commits ahead of main, so `mq-add` skipped them.

Fix: add two lines to [the wp-implementer brief](../../.claude/agents/wp-implementer.md) (and any matching `.claude/` doc): (1) never wrap `pnpm e2e*` in `timeout`; use Bash `run_in_background` for long runs and let the router's limits apply; (2) commit in the worktree before running gates, so the branch is ahead of main when the coordinator queues it.
