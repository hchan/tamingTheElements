---
status: done
added: 2026-11-30
size: S
sim: no
---

# Stop hook undercounts running builders

Measured 2026-11-30 about 23:30: `.claude/hooks/stop-agent-pool.sh` said "~9 of 15 builders still writing" while ListAgents showed 12 wp-implementer subagents running (several started 3-4 min earlier, mid cherry-pick or waiting in `tools/ci/wait-until.sh` or the cpu-slot queue, so their output files were quiet). Another time it said ~12 while ListAgents showed 13. The undercount makes the hook demand launches past the pool size.

Cause: the hook only counts `a*.output` files modified in the last 3 minutes (`find -mmin -3`). A quiet but running builder drops out.

Fix: count a builder until its output tail shows end_turn or SubagentStop, with a long ceiling (6 h, same as claims) only to drop crashed agents; the 15-min quiet rule for reporting a stalled agent stays separate from the pool count. Planners stay excluded.
