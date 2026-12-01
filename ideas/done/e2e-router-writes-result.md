---
status: done
added: 2026-11-30
size: S
sim: no
---
# e2e router writes .scratch/e2e-result.json

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
tools/ci/e2e-route.ts writes an E2eResult JSON to .scratch/e2e-result.json in the worktree at exit (every exit path, including 94/95/96), using e2e-result.ts classify and the run sha vs HEAD.

## Files
tools/ci/e2e-route.ts, tests/repo/e2e-route-result-file.test.ts (new)

## Test that fails without the change
No .scratch/e2e-result.json exists after a stubbed exit 94 today.

## Acceptance
File written for pass, red and 94 with correct code, verdict, runSha, headSha. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After e2e-result-contract.

## Parallel
Parallel with other slices that do not touch e2e-route.ts.
