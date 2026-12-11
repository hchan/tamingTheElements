---
status: idea
added: 2026-12-10
sim: no
priority: medium
---

# cpu-slot: a wait timeout must fail, not run a different command

Three measurement builders (freeze-rider, Echo chime, terrain fire-burn; 2026-12-10) waited in a 12-14 deep cpu-slot queue. When the wait timed out, `tools/ci/cpu-slot.ts` replaced the queued sim command with its own fallback checks (a typecheck). The builders took the exit as a finished run. The freeze-rider control run was contaminated, the Echo and terrain builders lost earlier attempts, and two of them then bypassed cpu-slot (`TTE_CPU_SLOT_SKIP=1`, direct `nice` runs), which spikes load.

## Proposal

1. S: on a wait timeout, exit non-zero with a one-line `cpu-slot: wait timed out after N s, command NOT run` and run nothing else; a test pins that the wrapped command is not replaced.
2. S: print the oldest holder and its command next to the queue position, so a waiter can tell minutes from hours.

Check first that `tools/ci/cpu-slot.ts` is not in `tools/ci/pool-frozen.ts` (frozen files need the owner).
