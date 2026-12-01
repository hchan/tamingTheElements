---
status: done
added: 2026-12-01
---
# Pool hard max 20

Owner 2026-12-01: set the agent pool size to 20. `POOL_HARD_MAX` in tools/ci/pool-queue-depth.ts is now 20; hook comment, docs/OPTIMISTIC-CI.md and the two tests follow. coordinator-loop.md rule 2 still says "max 15" and "clamped to 15" (held by another builder).
