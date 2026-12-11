---
status: done
added: 2026-12-10
sim: no
size: S
priority: medium
---

# idea-move-stale: ENOBUFS and claimed ideas

## Problem

`tsx tools/ci/idea-move-stale.ts --dry-run` crashed with `spawnSync git ENOBUFS` (full `git log` subjects are about 1.05 MB, over the 1 MiB default), and it moved ideas that had a claim lock.

## Progress

- DONE: reads `--merges --format=%s` only, `maxBuffer` 64 MiB, skips slugs with a claim lock and reports them as `skippedClaimed`. Tests in tests/repo/pool-next-unmoved-move.test.ts. The remaining slice (run in a worktree, send through merge:queue) stays in ideas/in-progress/pool-next-auto-move-merged-ideas.md.
