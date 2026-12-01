---
status: done
added: 2026-11-30
size: S
sim: no
---
# coordinator-loop rules 3, 5, 6, 9 for the new cadence

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Edit .claude/rules/coordinator-loop.md: rule 5 'risk rows: check:builder --pc-only in the worktree; merge runs the cheap check'; rule 6 add 'first red freezes'; rule 9 last sentence: a builder's gate is gate:fast, the hourly PC gate is the full check; link OPTIMISTIC-CI.md#cadence.

## Files
.claude/rules/coordinator-loop.md (plus any tests/repo pin on its text)

## Test that fails without the change
A cadence-doc-links assertion (docs-cadence-links-test) fails while the file lacks the link.

## Acceptance
Rules read as above; link present. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After docs-cadence-table-optimistic-ci and check-builder-pc-only.

## Parallel
Parallel with the other docs slices (one file each).
