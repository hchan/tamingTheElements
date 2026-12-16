---
status: done
added: 2026-11-30
---
# Nightly red at e580ded is resolved on current main (full-gate-on-merged-main-sanity)

Source: `pnpm nightly:status` at 2026-11-30: precheck `gate:commit` at e580ded FAIL, test step 446 s.

## Findings

- Failing tests (all in the `repo` project): `tests/repo/worktree-prune.test.ts` (13 tests, the
  `AssertionError: expected false to be true` / `expected true to be false` lines; fixtures for removal, salvage,
  idle, locked, dry-run, `--max`, young-worktree guard) and one `tests/repo/pc-snapshot.test.ts > planSource >
  rejects unsafe ids` (stderr showed `git push -q origin main` failing).
- On current main (f5044c27a) `corepack pnpm exec vitest run tests/repo/worktree-prune.test.ts
  tests/repo/pc-snapshot.test.ts`: 2 files passed, 32 tests passed (27 s). Not red now.
- Likely cause: worktree-prune fixtures were mid-change at e580ded (later commits c93e2d348 "Prune skips young
  worktrees and cleans orphan dirs", 5704033f7, 83d1a913c touch both tool and test); the red is stale.
- Residual: `nightly:status` still says last green full run 396f450 is older than origin/main (3557 commits)
  and nothing newer was run; a fresh full gate:commit on main is what clears NOT PUSHED.
- The pc-snapshot failure mentioning `git push` suggests a test fixture could reach a real `origin` when run
  under the nightly job's environment; worth checking that fixtures never push to the real remote.

## Progress

- DONE slice: identify failing tests and confirm green on current main.
- DONE slice (settled by the 2026-11-30 audit line below): audit tests/repo/pc-snapshot.test.ts for any path that can run `git push` against the real origin.
- DONE slice (2026-11-30 audit): the only `git push` in tests/repo/pc-snapshot.test.ts is line 29, run with `cwd` = a
  fixture clone of a fixture bare `origin.git` under `.scratch/snap-*`, with `cleanGitEnv` scrubbing inherited GIT_*
  variables. No path reaches the real origin; no code change needed. The stderr line was the fixture's own push.
