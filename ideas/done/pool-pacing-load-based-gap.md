---
status: done
size: S
added: 2026-11-29
---
# Pacing guard: skip the 5-minute gap when Mac load1 is low

`pool:check --claim` refuses a claim while another claim is under 5 minutes old (`PACING_GAP_MS`, tools/ci/pool-check.ts). That caps refill at about one builder per 5 minutes, so 3 to 10 builders takes about 35 minutes however many ideas are ready. The guard exists for the 2026-11-30 incident (four launches at load1 20 took load1 to 67). The Mac is now at load1 about 12 and e2e waits for the PC.

Do: in `pacingVerdict` take the current load1; below a limit (about 15, a constant in one module, tests import it) the gap shrinks to about 1 minute; at or above it the 5 minutes stay. Keep the window rule. Test: verdict with load 8 vs 18 for a 2-minute-old claim. Also let `--claim` wait out a window of 5 minutes or less itself instead of needing a Monitor per claim.

Owner decision pending: the owner asked about the guard on 2026-11-30; confirm the load limit before building.

Closed 2026-11-30: PACING_GAP_LOW_LOAD_MS / PACING_LOW_LOAD at tools/ci/pool-check.ts:48-49,114 (gap 30 s below load1 20); claim waits by default (pool-check.ts:3, commit 846c4a6ba).
