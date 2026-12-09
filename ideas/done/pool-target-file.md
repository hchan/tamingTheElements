---
status: done
added: 2026-12-01
---
# Pool target from a gitignored file

Goal: the coordinator cannot set session env, so `TTE_POOL_TARGET` is unusable for it. Add `.claude/agent-pool.target` (one integer, gitignored, clamped to 15). Precedence: env `TTE_POOL_TARGET`, then the file, then `poolTarget(TTE_CPU_SLOTS)` (slots + 5). Invalid, zero or missing values fall through.

Files: `tools/ci/pool-queue-depth.ts` (`resolvePoolTarget`, `--target`), `.claude/hooks/stop-agent-pool.sh` (comment; it uses `--target`), `.gitignore`, `.claude/rules/coordinator-loop.md`, `docs/OPTIMISTIC-CI.md`, tests in `tests/repo`.

Acceptance: file sets target; env beats file; bad/missing file falls back; clamp to 15. The coordinator creates the real file (owner wants 10).
