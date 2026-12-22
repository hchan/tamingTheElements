---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# Nightly not pushed 2026-12-22: open PC red with no descendant green

The 02:00 push refused ("open PC gate red f1426d3 ... no push until a green gate follows it"). f1426d3 entered main through "Merge branch 'main'" merges after the last PC green, and the PC gate tick is quiet 22:30-07:00, so no green could follow before 07:00. Fix: when a push slot refuses only on such open reds, submit one on-demand PC gate per night (`tools/ci/push-slot-ondemand.ts`, wired in `push-slot.ts`).

## Outcome

A push slot (23/02) that refuses only on open PC gate reds with no descendant green now submits one on-demand `pc:gate submit --force` per night (marker `tte-gate/ondemand-gate-night.json`), so the 05:00 slot can push on its green. Code: `tools/ci/push-slot-ondemand.ts` (pure `onDemandGateDecision`), `maybeSubmitOnDemandGate` in `tools/ci/push-slot.ts`. Test: `tests/repo/push-slot-ondemand.test.ts`.
