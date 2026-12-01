---
status: done
added: 2026-11-30
size: S
sim: no
---
# Cadence link test for all docs

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Extend tests/repo/cadence-doc-links.test.ts: each of CLAUDE.md, coordinator-loop.md, wp-implementer.md, TESTING.md, gpu-pc.md, PROCESS-FLOW.md links OPTIMISTIC-CI.md#cadence and none says 'every 30 min' or '~30 min' for the gate.

## Files
tests/repo/cadence-doc-links.test.ts

## Test that fails without the change
Fails until every doc slice has merged (it is the final check).

## Acceptance
Test green on main after all docs slices. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
Last: after every docs-* slice and docs-cadence-table-optimistic-ci.

## Parallel
Not parallel; run alone at the end.
