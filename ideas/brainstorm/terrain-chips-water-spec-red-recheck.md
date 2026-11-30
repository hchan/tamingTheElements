---
status: idea
size: S
added: 2026-11-30
sim: no
---

# terrain-chips-water spec red recheck

Branch `e2e-raw-waits-stage-tour-misc` (worktree `/Users/henry.chan/claudetmp/wt-rw-stm`, commit 54fabd0a1) migrated raw waits. `tests/e2e/terrain-chips-water.spec.ts:23` timed out at 60 s on the PC: stuck in `page.screenshot` waiting for fonts and in the `frames()` rAF evaluate. PC load was 19-21; the rerun exited 95.

## Brief

Run that spec on main and on the branch in one PC session and record both results. If it is red on main too, add it to `tools/ci/known-red.json` with detail (file:line, log tail) and queue the branch. If it is green on main and red on the branch, fix the branch.

## Attempt 2026-11-30 (inconclusive)

Main (f7183941f), `pnpm e2e -- tests/e2e/terrain-chips-water.spec.ts --repeat-each 3`:
- run 1: `e2e ran on: PC (job 20261130-050033-short-efcb59, short lane) -> exit 3` (PC ssh reset, earlier job 20261130-045614-short-d4c975 lost while overlapping two other jobs).
- run 2: `e2e ran on: PC (job 20261130-050631-short-332780, short lane) -> exit 95` (lock wait timed out after 2701 s queued behind other short jobs).
No spec result on main, so the branch run was not started. Retry when the PC queue is short; the idea stays open.
