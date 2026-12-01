---
status: done
added: 2026-11-30
size: S
sim: no
---
# pc-gate-notify: use E2eResult for nightly e2e lines

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Later slice: pc-gate-notify uses E2eResult (code, verdict, failing file:line, next) to format nightly e2e RED lines.

## Files
tools/ci/pc-gate-notify.ts and its test

## Test that fails without the change
A RED line for a result with code 93 says 'not red, resubmit' (today a generic line).

## Acceptance
Lines carry file:line and next step. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After e2e-result-contract and e2e-router-writes-result. Later, low priority.

## Parallel
Parallel with anything not touching pc-gate-notify.ts.
