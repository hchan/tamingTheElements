---
status: done
added: 2026-12-24
priority: low
---

# cpu-slot says it waited 1800 s when it gave up at once on load

## Problem
`acquireSlot` (tools/ci/cpu-slot.ts) returns undefined at once when `skipLoadWait` is set and load1 is over the cap, and `withSlot` then prints the timeout line ("wait timed out after 1800 s, command NOT run"). Seen 2026-12-24 at load1 about 30 on `gate:builder-lite` and on a direct wrapped vitest run: both exited 75 within seconds, so a reader thinks a half-hour wait happened.

## Proposed fix
Print a load line (load1, cap, "not waiting") for that path; keep exit 75.

## Test
A unit test that the load refusal's message names the load and no wait time.

## Outcome
`withSlot` now prints `cpu-slot: load1 N > cap N, did not wait, command NOT run` for a load refusal (or `stopped waiting after N s` when load rose during a slot wait); exit stays 75 and the real timeout line is unchanged. `resubmit-gate-decide.ts` now classes it as `load-refusal`, not `cpu-timeout`. Test: `tests/repo/cpu-slot.test.ts`.
