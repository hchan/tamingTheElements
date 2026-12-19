---
status: in-progress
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

Open 2026-12-19: flake unreproduced; needs a few clean full tests/repo runs on main or a recurrence naming the cause.
