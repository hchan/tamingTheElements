---
status: done
added: 2026-11-30
size: S
sim: no
---
# wp-implementer: gate:fast replaces gate:commit

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Edit .claude/agents/wp-implementer.md step 6 (gate:fast replaces gate:commit, drop the cpu-slot wait and TTE_CPU_LOAD_WAIT, risk rows run check:builder --pc-only, e2e only for browser-visible code) and step 10 (--gate <gate:fast|check:builder|skipped>, --e2e-result .scratch/e2e-result.json). Check tests/repo/builder-*.test.ts pins first.

## Files
.claude/agents/wp-implementer.md, any builder-* test pin

## Test that fails without the change
Link/wording assertion in the cadence-doc-links test.

## Acceptance
Steps 6 and 10 updated; pins green. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After docs-cadence-table-optimistic-ci, check-builder-pc-only and builder-result-e2e-json.

## Parallel
Parallel with other docs slices.
