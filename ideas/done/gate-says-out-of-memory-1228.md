---
status: done
added: 2026-12-28
priority: medium
size: S
sim: no
class: bug
---

# A gate step that runs out of memory or is killed says so, and a tick with nothing to write no longer reads as no tick

## Goal

A full PC check printed only `FAIL lint 237.3 s` when lint had run out of Node heap, 5000 lines above. `pnpm pc:gate status`
printed `STALE: no tick for 73 min` while ticks ran every few minutes, because a skipped or collect-only tick wrote nothing.

## Files

- `tools/ci/gate-pure.ts`
- `tools/ci/gate-result.ts`
- `tools/ci/gate.ts`
- `tools/ci/gate-steps.ts`
- `tools/ci/gate-fast.ts`
- `tools/ci/gate-pc.ts`
- `tools/ci/check-pc.ts`
- `tools/ci/builder-gate-ledger.ts`
- `tools/ci/pc-gate-failure.ts`
- `tools/ci/pc-gate.ts`
- `tools/ci/pc-gate-store.ts`
- `tools/ci/pc-gate-logic.ts`
- `tools/ci/pc-gate-status.ts`
- `tests/repo/gate-crash-detail.test.ts`
- `tests/repo/pc-gate-tick-trace.test.ts`
- `ideas/done/gate-says-out-of-memory-1228.md`

## Outcome

- A step that died with no finding reads `lint: ran out of memory (Node heap limit), no lint finding` or
  `build: killed by SIGKILL, no build finding` in the gate:commit and gate:fast output, the gate summary and result, check:pc,
  the builder job ledger and the PC gate red detail. A finding in the log still leads. Test: `tests/repo/gate-crash-detail.test.ts`.
- A completed tick writes `tte-gate/pc-gate-tick.json`; the `no tick` alarm takes the newer of that and the status file's
  `updatedAt`. A tick that throws or finds the lock held leaves no trace. Test: `tests/repo/pc-gate-tick-trace.test.ts`.
- Not run: no real gate, PC job or tick. The parsers were read against the saved log of the failed job.
