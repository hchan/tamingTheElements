---
status: done
added: 2026-11-30
size: S
sim: no
---
# builder-result: check:builder gate label

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
In tools/ci/builder-result.ts L14-23 add check:builder to GATE_LABELS; keep FALLBACK_LABEL only as history. cpu-fallback.ts and cpu-slot.ts untouched.

## Files
tools/ci/builder-result.ts, tests/repo/builder-result-file.test.ts

## Test that fails without the change
--gate check:builder is rejected today.

## Acceptance
Label accepted and rendered; cpu-fallback and cpu-slot tests green. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
After builder-result-e2e-json (same file).

## Parallel
Not parallel with builder-result-e2e-json.
