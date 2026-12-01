---
status: done
added: 2026-11-30
size: S
sim: no
---
# PROCESS-FLOW e2e failure-path table plus drift test

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Add section 5 'e2e failure paths' to docs/PROCESS-FLOW.md (table: path, exit, detects, builder next, coordinator next; rows: pass, spec red on branch, red on branch green on main, flake, usage 2, upload 3, no runner 89, bundle 92, job lost 93, PC down 94, PC busy 95, frames stall 96, setup/disk 97, line filter 98, timeout 124, interrupted 130, ssh 255, run-sha mismatch, queue cap, known-red only). Add a test that ties it to E2E_EXITS and to every failStep(N)/PcError(...,N)/exit const in e2e-route*.ts, pc-decide.ts, e2e-route-args.ts.

## Files
docs/PROCESS-FLOW.md, tests/repo/e2e-exit-table.test.ts (new)

## Test that fails without the change
Code 124 is in E2E_EXITS but missing from the doc table (and the reverse).

## Acceptance
Every numeric code in E2E_EXITS is in the table and vice versa; every exit constant in the router files is an E2E_EXITS key. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After e2e-result-contract. docs-process-flow-cadence edits the same doc and must come after this.

## Parallel
Parallel with other slices not touching PROCESS-FLOW.md.
