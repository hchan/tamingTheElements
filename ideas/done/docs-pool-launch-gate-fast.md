---
status: done
added: 2026-11-30
size: S
sim: no
---
# pool-launch brief text: gate:fast

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Update the brief text at tools/ci/pool-launch.ts L31-35 to say gate:fast per merge and the risk-row rule, and its test.

## Files
tools/ci/pool-launch.ts, its test

## Test that fails without the change
The test asserts the new brief text (old text mentions gate:commit).

## Acceptance
Text and test match the cadence table. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After docs-cadence-table-optimistic-ci.

## Parallel
Parallel with other docs slices.
