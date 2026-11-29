---
status: done
shipped: tools/ci/cpu-slot.ts skipLoadWait (load1 over cap at start goes straight to cpu-fallback; TTE_CPU_LOAD_WAIT=1 restores waiting), test in tests/repo/cpu-slot.test.ts
added: 2026-11-29
---

# gate:commit exit 75: skip the cpu-slot wait when load1 is over the cap

sim: no | size: small | blocked-by: none

Builders lose about 3 minutes per `gate:commit` run waiting for a cpu-slot under load, then get exit 75 and fall back to the manual path anyway (estimate from builder reports, not measured).

Proposal: when load1 already exceeds the cap, go straight to `tools/ci/cpu-fallback.ts` instead of waiting for the slot. Add a test that fails without it (load above cap must not enter the slot wait).

Related: [gate-commit-cpu-slot-fast-fail](../done/gate-commit-cpu-slot-fast-fail.md) (same family; check for overlap before building and merge the two if the same code path).
