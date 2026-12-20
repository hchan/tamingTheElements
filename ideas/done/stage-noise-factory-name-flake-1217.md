---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# stage-noise-factory-name failed once in a full tests/repo run

`tests/repo/stage-noise-factory-name.test.ts` failed once inside a full `tests/repo` run and passed alone.

## Evidence (measured 2026-12-17, worktree with main's node_modules symlinked)

- Alone, 30 runs (`node_modules/.bin/vitest run tests/repo/stage-noise-factory-name.test.ts`): 30 of 30 passed.
- Full `--project repo`, 2 runs: both 1285 files passed, 18742 tests passed, 0 failed.
- Not reproduced. The test only does two `readFileSync` calls on relative paths (cwd dependent): `node_modules/phaser/...` and `src/game/fx/stage-noise.ts`. No other `tests/repo` file writes either path (their writes go to temp roots); no `chdir` in tests.

## Unverified hypothesis

The original red likely came from the checkout itself changing under the run (a missing or relinked `node_modules`, or a concurrent edit of `stage-noise.ts` by another session), not from shared test state.

## Change

The test now wraps reads to report cwd and path on a read error, and its `expect` messages print the actual registered factory name and the actual `add.*noise` call. The next occurrence shows actual vs expected. If it recurs with a read error, look at what touched `node_modules` (disk-guard, worktree relink) at that time.

## Owed

- Built: the diagnostic change (read-error context, actual vs expected in `expect` messages). Not proven fixed: the flake did not reproduce (30/30 alone, 2/2 full run). Stays in-progress until a full `tests/repo` run on main has gone clean for a few runs, or it recurs and the new messages name the cause.

## Closed 2026-12-19

`corepack pnpm -s pc:greens --n 10` (2026-12-19): PC full-gate passes on main after the diagnostic (f53ad7425) at 5ee9704, e4acc02, 902d0c7, 717dff7, 384710c, f4eb00b, c2ff904, 1a28efb. The two reds (c434fa8, 9ea3e63) say "test 1 failed"; no PC gate log from 2026-12-17 to 19 shows a stage-noise-factory-name failure (the 2026-12-19 unit log lists it as passed). No recurrence, so closed.
Open 2026-12-19: flake unreproduced; needs a few clean full tests/repo runs on main or a recurrence naming the cause.
