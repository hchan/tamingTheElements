---
status: done
added: 2026-12-01
source: careful-cleanup-of-4060-files
---
# gpu:remove owner-scoped verb

There is no per-job remove verb; ctl.py `gc` is not owner-scoped. Add `pnpm gpu:remove <id>` (tools/gpu-queue/jobs.ts plus a ctl.py `remove --owner` verb): dry-run default (`--yes` to delete), refuses non-final jobs, other owners' jobs and jobs referenced by the nightly target, pc:gate status, known-red.json, the red inbox or recent pc-run-ledger rows. Tests that fail without it (refusal cases, dry run deletes nothing). Then point the skill careful-cleanup-of-4060-files at it.
