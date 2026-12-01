---
status: done
added: 2026-12-01
---

# slo-t5-stop-hook

T5 of the gate-miss plan: `.claude/hooks/stop-agent-pool.sh` reads `tte-gate/slo-status.json` (sed/grep only) and blocks the stop (exit 2, any load) on an unacked breach/escalate finding or a status file older than 15 min while the pool is on. Escalations append once to the handoff file. Tests in `tests/repo/stop-agent-pool-hook.test.ts`.
