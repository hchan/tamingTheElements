---
status: done
added: 2026-11-29
---
# Pool launch and Stop hook respect the battery floor

Owner rule (2026-11-29): no new builders while the battery is at or below 20%, even on AC. Today the coordinator has to remember it, and `.claude/hooks/stop-agent-pool.sh` keeps ordering launches while the battery reads 19-20%.

Goal: `pnpm pool:check --claim` exits with a new code (say 14) when `pmset -g batt` shows 20% or less, and `stop-agent-pool.sh` stays quiet in that case and prints the measured percentage once.
Files: `tools/ci/pool-check.ts`, `tools/ci/pool-disk.ts` (or a small `pool-battery.ts`), `.claude/hooks/stop-agent-pool.sh`, `tests/repo/pool-check.test.ts`.
Acceptance: a test with an injected battery reading proves exit 14 at 20% and a normal claim at 21%; non-macOS or an unreadable battery does not block.

Done 2026-11-29: battery guard in tools/ci/pool-battery.ts, exit 18.
