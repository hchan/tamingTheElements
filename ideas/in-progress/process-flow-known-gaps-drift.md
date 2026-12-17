---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# process-flow-known-gaps-drift

## Goal

`docs/PROCESS-FLOW.md` "Known gaps" bullet 1 (~line 133) says no nightly stage reads `pc:gate` and slice B1 is in flight. Today `readsPcGate('tools/ci')` (tools/ci/nightly-sim.ts) is true for nightly-push, nightly-diagnose, nightly-diagnose-slot and nightly-fix, and false only for nightly-collect-precheck, nightly-fix-loop and nightly-fix-prep. Bullet 3 says `dev.tte.pc-gate-tick` is uninstalled, but `docs/OPTIMISTIC-CI.md` says it is installed. Fix both bullets in the doc.

## Test

Add a case to `tests/repo/nightly-sim-gate-placement.test.ts` pinning the stage list in the doc to `readsPcGate`, and that the pc-gate-tick install claim agrees with OPTIMISTIC-CI.md.

## Acceptance

Doc matches the code; the new case fails on the old text; docs plus that test only.
