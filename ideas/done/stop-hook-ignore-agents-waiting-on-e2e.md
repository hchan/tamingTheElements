---
status: done
added: 2026-11-29
sim: no
size: S
---

# Stop hook does not count an agent waiting on a background e2e as a gap

`.claude/hooks/stop-agent-pool.sh` compares running builders with 10 and blocks the stop when short. A builder that reports "completed, waiting on background e2e" is counted as finished, so the hook re-blocks and demands a refill although that builder still holds its claim and will resume on the e2e notification. Treat such an agent (its `pool:check` claim is still held and a background e2e job is registered for its worktree) as running when computing the gap. Add a test of the gap computation with one such agent.

Files: .claude/hooks/stop-agent-pool.sh (and its pure helper if any), tests/repo/. Related: `process-self-heal-hooks`.

Done 2026-11-29: the hook counts a worktree with a fresh claim (<git common dir>/tte-locks/claims) and a live job file (tte-locks/bgjobs/*.json: {worktree, pid}) as running; test in tests/repo/stop-agent-pool-hook.test.ts. Nothing writes bgjobs files yet: see ideas/brainstorm/register-bgjobs-from-e2e-router.md.
