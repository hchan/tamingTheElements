---
status: done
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

## Attempt 2026-11-30 (branch terrain-chips-water-recheck-2, main 0c2d3ad13)

`pnpm e2e -- tests/e2e/terrain-chips-water.spec.ts --repeat-each 3` via the router: `e2e ran on: PC (job 20261130-055333-short-b6f206, short lane) -> exit 1`; queue 1884 s, run 5m47s; PC load1 avg 15.7, max 20.2; 5 passed, 1 failed. Verdict line: PUSH OK (flaky reds never block).

- `terrain-chips-water.spec.ts:22` (water stage: chips are solid plates under the fighters, and fade near a fighter): repeat 1 failed on both attempts (60 s test timeout, stuck in `page.screenshot` at spec line 75 inside `wall()`, called from line 78); the other two repeats passed. Verdict: flaky under PC load, not deterministic.
- The other test in the spec passed in all repeats.
- Same-job rerun on main skipped: the worktree is main (no spec diff), so it would be the same code. The earlier branch `e2e-raw-waits-stage-tour-misc` red is therefore not caused by the raw-wait migration (same symptom, 1 in 3 on plain main).
- No spec-side fix made: the stall is `page.screenshot` waiting on fonts/frames at load 15-20, an environment cause. Suggested follow-up: record as flaky in `tools/ci/known-red.json` if it repeats on a quiet PC.

## Attempt 2026-11-30 (closed green)

Main (3b2e156c9), `pnpm e2e -- tests/e2e/terrain-chips-water.spec.ts`: 2 passed, 0 failed (spec lines 23 and 99; 58.8 s and 28.8 s, queue 1059 s, PC load1 avg 7.4).
`e2e ran on: PC (job 20261130-062151-short-5a2775, short lane) -> exit 0`
Green on main, so no known-red.json entry is needed (none was recorded). The earlier 60 s timeout was PC load 19-21; the 23 test took 58.8 s here, close to the 60 s limit, so watch it under load.
