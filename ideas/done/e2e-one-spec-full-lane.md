---
status: done
added: 2026-12-01
---

# e2e-one-spec-full-lane

## Problem

`pnpm e2e -- tests/e2e/idle-motif.spec.ts` (4 tests) became PC job `20261201-205751-full-69a005`, queued behind `...-full-c723c8`.

Root cause: the lane is picked from the Playwright test count (`pickLane`, <= 150 is short; the count works for this spec, so the count was not the problem). `pcLane` in `tools/ci/pc-decide.ts` then spills a short run to the full lane whenever the short lane is busy, the full lane idle and no GPU job runs; only `--pc-lane`/`--full` (`laneForced`) blocked the spill. A named one-spec run was not "forced", so it spilled, then waited behind a second full job that arrived after the probe. Inferred from the code path: the probe view of the 2026-12-01 job is not recorded, so this is not reproduced from live data.

## Fix

Explicit spec-file args count as forced (`SPEC_FILE` in `e2e-route-lanes.ts`, used for `forced` in `runRoutedCore`): no spill. Runs without spec files still spill. Count-unknown still goes full (safe default).

## Test

`tests/repo/e2e-route-routed.test.ts`: the one-spec case is red before the change, green after; the no-spec spill case is pinned.
