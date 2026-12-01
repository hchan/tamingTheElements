---
status: done
added: 2026-11-30
size: S
sim: no
---
# TESTING.md: cadence links

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
docs/TESTING.md L56, L321-325 (cpu-slot fallback paragraphs become a history note), L360, L367: link to OPTIMISTIC-CI.md#cadence instead of restating.

## Files
docs/TESTING.md

## Test that fails without the change
cadence-doc-links assertion: TESTING links the cadence anchor and has no 'every 30 min' for the gate.

## Acceptance
Edits done; docs tests green. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After docs-cadence-table-optimistic-ci.

## Parallel
Parallel with other docs slices.
