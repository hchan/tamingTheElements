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
