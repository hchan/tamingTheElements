---
status: done
added: 2026-11-30
size: S
sim: no
---
# check:builder --pc-only

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Add --pc-only to check:builder so a risk-row branch runs the full gate:commit on the PC in its worktree and exits 94/95 (report) instead of falling back to the Mac. Needed for coordinator decision 2.

## Files
tools/ci/check-builder-route.ts, tools/ci/check-builder.ts (if needed), tests/repo/check-builder-route.test.ts

## Test that fails without the change
pcOnly with PC-down (94) yields no Mac placement (today it falls back).

## Acceptance
Test passes; default behaviour unchanged. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
None. Must merge before docs-rule9-replace and docs-wp-implementer-gate-fast (they cite --pc-only).

## Parallel
Parallel with everything else.
