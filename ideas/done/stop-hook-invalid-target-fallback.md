---
status: done
added: 2026-11-30
---
# Stop hook: invalid TTE_POOL_TARGET falls back to 15

Goal: `.claude/hooks/stop-agent-pool.sh` defaults TTE_POOL_TARGET to 15 but fell back to 10 when the value was not a number. Make the fallback 15 and pin it with a test.

Files: `.claude/hooks/stop-agent-pool.sh`, `tests/repo/stop-agent-pool-hook.test.ts`.
