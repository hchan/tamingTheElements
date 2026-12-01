---
status: done
added: 2026-11-30
size: S
sim: no
---
# OPTIMISTIC-CI: canonical cadence table

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Add a '## Cadence (canonical)' section to docs/OPTIMISTIC-CI.md: per merge gate:fast; risk rows get PC gate:commit in the worktree; hourly PC gate:commit on the tip of main if changed, 07:00-22:30; first red freezes (and a freeze blocks the 02:00 push); 23:00 full e2e on the PC; 02:00 push on green or known-red-only. Fix stale lines L6, L17, L35-43, L97-101, L124 (and note the hourly gate:fast lane is retired).

## Files
docs/OPTIMISTIC-CI.md, tests/repo/cadence-doc-links.test.ts (new, asserts the heading exists; docs-cadence-links-test extends it)

## Test that fails without the change
Heading '## Cadence (canonical)' absent today; the new test fails.

## Acceptance
Heading present, table matches the parent idea's baseline. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
None. Wave A. Must merge before every docs-* link slice (they link OPTIMISTIC-CI.md#cadence).

## Parallel
Parallel with all code slices.
