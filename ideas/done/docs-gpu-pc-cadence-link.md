---
status: done
added: 2026-11-30
size: S
sim: no
---
# gpu-pc rule: cadence link

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Edit .claude/rules/gpu-pc.md L15 to link OPTIMISTIC-CI.md#cadence.

## Files
.claude/rules/gpu-pc.md

## Test that fails without the change
cadence-doc-links assertion for gpu-pc.

## Acceptance
Link present, no stale 30 min claim. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After docs-cadence-table-optimistic-ci.

## Parallel
Parallel with other docs slices.
