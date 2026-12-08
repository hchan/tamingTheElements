---
status: done
priority: high
sim: no
size: S
added: 2026-12-08
---

# Stop hook: count Agent-tool subagents as builders

The Stop hook (.claude/hooks/stop-agent-pool.sh) excludes Agent-tool subagents as planners and escalated 128 turns at 0 builders while ListAgents showed running builders. Count subagents whose prompt names a worktree slug as builders, or read the ListAgents state, so the escalation matches reality. Also skip escalation while scouts run.
