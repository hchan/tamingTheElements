---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# pool:check --next hides ideas whose Progress records a finished slice

`finishedReason` (`tools/ci/pool-check-next.ts`) already hides ideas whose `## Progress` has "HARD STOP", "blocked" or "already on main" (see [pool-next-hide-files-already-on-main](../brainstorm/pool-next-hide-files-already-on-main.md)). Extend it to Progress lines that record a finished slice when no open slice remains, so a part-done idea is not relaunched as a whole.

Needs a marker convention (for example `- DONE slice:` and `- OPEN slice:`) documented in `ideas/README.md`. Tests in `tests/repo/pool-next.test.ts`: done-only progress hides the idea, an open slice keeps it listed.

## Progress

- 2026-11-29: `slicesFinished` in tools/ci/pool-check-next.ts, README convention, test in tests/repo/pool-next.test.ts.
