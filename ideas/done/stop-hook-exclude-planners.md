---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# Stop hook counts only builders, not scouts or planners

Problem: .claude/hooks/stop-agent-pool.sh counts scouts (small-planner) as running, so the reported gap is wrong.
Change: count only wp-implementer builders; hook test with a mixed list.
Files: .claude/hooks/stop-agent-pool.sh, hook test.
