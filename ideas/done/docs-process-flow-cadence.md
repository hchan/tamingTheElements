---
status: done
added: 2026-11-30
size: S
sim: no
---
# PROCESS-FLOW: cadence and freeze wording

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Edit docs/PROCESS-FLOW.md L27 and L41-51 (freeze wording: first red freezes; link the cadence anchor).

## Files
docs/PROCESS-FLOW.md

## Test that fails without the change
cadence-doc-links assertion for PROCESS-FLOW.

## Acceptance
Wording and link updated. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After e2e-exit-table-doc-test (same file) and docs-cadence-table-optimistic-ci.

## Parallel
Not parallel with e2e-exit-table-doc-test.
