---
status: done
added: 2026-11-30
size: S
sim: no
---
# PC gate: hourly cadence for gate:commit

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Add GATE_MIN_GAP_MS (60 min) and lastSubmitAt to PcGateStatus. In decide() (pc-gate-logic.ts L96-100), after the unchanged-sha skip (keep it), skip when the last gate ran under 60 min ago, unless state is red, not-run or unreachable (a fix must not wait an hour). submitted() (L147-150) stamps lastSubmitAt. Fix the wrong 30 min comments at L1, L8, L213 (tick is 300 s via launchd, TICK_STALE_MS keeps 60 min). SUPERSEDE_PENDING_MS and STALE_PENDING_MS unchanged. Also assert a 22:25 submit is still collected after 22:30 (quiet window unchanged).

## Files
tools/ci/pc-gate-logic.ts, tools/ci/pc-gate.ts, tests/repo/pc-gate-cadence.test.ts (new)

## Test that fails without the change
A second new main sha 20 min after a pass returns 'run' today (expected: skip); a red state 5 min later must return 'run' (bypass); 22:25 submit collected after 22:30.

## Acceptance
Tests above pass; pc-gate-behind-main, pc-gate-supersede, process-scenarios still green. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
Wave A, first of the pc-gate-logic.ts edits. Must merge before pc-gate-freeze-first-red and pc-gate-retire-hourly-fast (same file).

## Parallel
Parallel with e2e-result-contract and docs-cadence-table-optimistic-ci; NOT with the other two pc-gate-logic.ts slices.
