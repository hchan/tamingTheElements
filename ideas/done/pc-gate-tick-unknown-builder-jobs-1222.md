---
status: done
added: 2026-12-22
priority: low
size: S
sim: no
class: process
---

# pc:gate tick shows builder jobs as "unknown"

`pnpm pc:gate tick` prints "unknown" for PC gate jobs that builders submitted through check:builder or check:pc. Label them by branch and sha from the job metadata. Test in tests/repo.

## Outcome

Root cause: tools/gpu-queue/client.ts jobRawState listed jobs with `--owner c.owner`; the owner is derived from the caller checkout, so the main-checkout tick never saw jobs a builder worktree submitted (undefined, printed "unknown"). Fixed with `list --all` (read-only). Test: tests/repo/gpu-client-raw-state-all-owners.test.ts (fails without the change).
