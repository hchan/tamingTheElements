---
status: done
added: 2026-11-30
---

# stop-hook-skip-launch-demand-at-high-load

.claude/hooks/stop-agent-pool.sh should skip its launch demand when Mac load1 >= 27, matching the coordinator-loop load cap (no new agent at 28 or more). Test the hook with a stubbed load value.

Size: S. Non-sim. Filed from followups-1130g.
