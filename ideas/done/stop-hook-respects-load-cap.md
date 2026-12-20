---
status: done
added: 2026-12-17
priority: medium
sim: no
---

# Stop hook caps its launch order at the load rules

## Goal
`.claude/hooks/stop-agent-pool.sh` caps its "launch N" order at what the load rules allow: load1 >= 28 none, 20-28 one, < 20 two to four. It prints the cap and the load1 behind it, and also counts builders blocked on a named dependency so they are not ordered to be replaced.

## Why
The hook orders N launches regardless of load, contradicting coordinator-loop rule 3 and forcing the coordinator to pick between a hook order and the load cap.

## Test
Shell/tsx test with a stubbed load1: 30 gives 0, 24 gives 1, 10 gives the full count up to 4; output names the cap; a builder with a named blocker is counted as waiting.

## Files
.claude/hooks/stop-agent-pool.sh, tests/repo/stop-hook-load-cap.test.ts (check the existing stop-hook-* ideas for overlap before building).
