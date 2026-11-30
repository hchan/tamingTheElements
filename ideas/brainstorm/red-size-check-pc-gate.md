---
status: idea
priority: high
size: S
---
# Red: size:check fails in the PC gate on 985fa4d

PC gate raw-20261130-024336-unit-f56791 passed every stage except size:check (exit 1, 0.4 s). The fetched log has no size:check lines. Reproduce with `pnpm build && pnpm size:check` in a worktree (stale dist passes locally), find the failing check, fix it. Also make gate.ts print the size:check output on failure (the gate-summary firstError was empty). Files: tools/ci/size-check.ts, tools/ci/gate-steps.ts, a test. No src/core.
