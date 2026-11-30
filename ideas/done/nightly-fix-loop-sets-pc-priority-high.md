---
status: done
added: 2026-11-30
---

# Nightly fix loop sets TTE_PC_PRIORITY=high

Problem: the nightly fix loop's retries of a red do not jump the PC queue; only the spec-list match does.

Acceptance:
- The nightly fix loop exports TTE_PC_PRIORITY=high for its e2e retries so they jump the PC queue.
- A test fails without it (env asserted on the spawned retry).

Dependency note: the env var is read by priorityFor in tools/ci/pc-priority.ts (unmerged branch worktree-agent-aec2e7d9f49ac16b4); this change only sets TTE_PC_PRIORITY=high (pcRetryEnv in nightly-fix-state.ts) and works once that merges.
