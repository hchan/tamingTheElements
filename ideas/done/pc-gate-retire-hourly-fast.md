---
status: done
added: 2026-11-30
size: M
sim: no
---
# PC gate: delete the hourly gate:fast lane

Parent: [hourly-pc-gate-and-e2e-comms](../brainstorm/hourly-pc-gate-and-e2e-comms.md). Cadence baseline: per-merge gate:fast; gate:commit hourly on the PC only if main changed (quiet 22:30-07:00); full e2e nightly on the PC, then the 02:00 push.

## Goal
Remove the hourly gate:fast lane: pc-gate-logic.ts L195-242 (HOURLY_MIN_GAP_MS and its decide), pc-gate.ts L41-42, L143-147, L233-275 hourlyStep, L400-401, L477, and gate-pure hourlyFastBase. Per-merge gate:fast makes it redundant and it competes for cpu-short. Delete tests/repo/pc-gate-hourly.test.ts with it. NOTE: merge:queue refuses diffs that delete tests; the commit message must carry the explicit deleted-tests acknowledgement (coordinator decision 3). Split off the gate-pure part if it passes about 400 LOC or 3 files.

## Files
tools/ci/pc-gate-logic.ts, tools/ci/pc-gate.ts, tools/ci/gate-pure.ts (hourlyFastBase), tests/repo/pc-gate-hourly.test.ts (deleted)

## Test that fails without the change
A test that decide() never returns an hourly step and that no 'hourly' export remains (fails while the lane exists); the deleted test is the old pin.

## Acceptance
No reference to hourlyStep/HOURLY_MIN_GAP_MS/hourlyFastBase remains (grep); gate:fast green. `pnpm gate:fast` green; no package.json, docs/REPO-MAP.md or src/core/index.ts edit; no sim claim.

## Dependency order
Wave B. After pc-gate-hourly-cadence and pc-gate-freeze-first-red (all three edit pc-gate-logic.ts).

## Parallel
Not parallel with the other pc-gate-logic.ts slices; parallel with e2e and docs slices.
